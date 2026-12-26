// ==UserScript==
// @name         Image Text OCR
// @namespace    https://github.com/ChrisTorng/TampermonkeyScripts
// @version      2026-12-26_1.0.34
// @description  Recognize image text locally on request or when opening a standalone image, and expose it for browser translation.
// @author       Chris Torng
// @homepage     https://github.com/ChrisTorng/TampermonkeyScripts/
// @downloadURL  https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/ImageTextOCR.user.js
// @updateURL    https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/ImageTextOCR.user.js
// @match        http://*/*
// @match        https://*/*
// @exclude      *://*.christorng.idv.tw/*
// @noframes
// @run-at       document-body
// @grant        GM_xmlhttpRequest
// @grant        GM_listValues
// @grant        GM_deleteValue
// @connect      self
// @connect      storage.googleapis.com
// @connect      substackcdn.com
// @connect      substack-post-media.s3.amazonaws.com
// @connect      pbs.twimg.com
// @connect      cdn.jsdelivr.net
// @require      https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js
// ==/UserScript==

// BEGIN TM SCRIPT VERSION REGISTRY
;(function () {
const tmWebdiagControl = (function register(record) {
    const key = 'tm-webdiag:execution:v1';
    const identity = item => JSON.stringify([item.namespace, item.name, item.bundledIn !== null]);
    const protectedId = JSON.stringify(['https://github.com/ChrisTorng/TampermonkeyScripts', 'Web Diagnostics', false]);
    const validId = id => {
        try {
            if (typeof id !== 'string' || id.length > 1100) return false;
            const a = JSON.parse(id);
            return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && a[0].length <= 300
                && typeof a[1] === 'string' && a[1].length > 0 && a[1].length <= 200 && typeof a[2] === 'boolean'
                && JSON.stringify(a) === id;
        } catch (_) { return false; }
    };
    const fresh = () => ({ all: false, overrides: [], known: [] });
    let scope = 'unavailable', storage, page, navigationType;
    try {
        const root = window.top || window;
        const topLevel = root === window;
        // Accessing a cross-origin top URL throws; never guess its policy.
        page = topLevel ? location.href : root.location.href;
        storage = topLevel ? sessionStorage : root.sessionStorage;
        navigationType = (topLevel ? window.performance : root.performance)?.getEntriesByType?.('navigation')?.[0]?.type;
        if (storage && typeof page === 'string') scope = topLevel ? 'top' : 'same-origin-frame';
    } catch (_) { scope = 'unavailable'; }
    function read() {
        if (!storage || scope === 'unavailable') return { ...fresh(), available: false };
        try {
            const raw = storage.getItem(key);
            if (!raw) return { ...fresh(), available: true };
            if (raw.length > 300000) return { ...fresh(), available: true };
            const value = JSON.parse(raw);
            // Re-read the current top URL, including query and fragment, for SPA changes.
            const url = scope === 'top' ? location.href : window.top.location.href;
            if (value?.url !== url || typeof value.all !== 'boolean' || !Array.isArray(value.overrides) ||
                !Array.isArray(value.known)) return { ...fresh(), available: true };
            return { available: true, all: value.all,
                overrides: value.overrides.slice(0, 200).filter(a => Array.isArray(a) && a.length === 2 &&
                    validId(a[0]) && a[0] !== protectedId && typeof a[1] === 'boolean'),
                known: [...new Set(value.known.slice(0, 200).filter(validId))] };
        } catch (_) { return { ...fresh(), available: false }; }
    }
    function choice(state, id) {
        return id === protectedId || (state.overrides.find(a => a[0] === id)?.[1] ?? !state.all);
    }
    function save(state) {
        // Only the diagnostic panel/menu invokes this, after a trusted user action.
        if (scope !== 'top' || !storage) return false;
        try {
            const overrides = state.overrides.filter(a => validId(a[0]) && a[0] !== protectedId &&
                typeof a[1] === 'boolean' && a[1] === state.all).slice(0, 200);
            if (!state.all && !overrides.length) storage.removeItem(key);
            else storage.setItem(key, JSON.stringify({ url: location.href, all: state.all, overrides,
                known: [...new Set(state.known.filter(validId))].slice(0, 200) }));
            return true;
        } catch (_) { return false; }
    }
    const id = identity(record);
    // Fresh navigation (including opener-created tabs) starts normally. Only
    // a reload may apply a saved setting. The diagnostic clears inherited state.
    const reload = !navigationType || navigationType === 'reload';
    if (!reload && scope === 'top' && id === protectedId) {
        try { if (storage.getItem(key)) storage.removeItem(key); } catch (_) {}
    }
    const state = reload ? read() : { ...fresh(), available: scope !== 'unavailable' };
    const enabled = choice(state, id);
    const control = { protocol: 1, enabled, scope: state.available ? scope : 'unavailable' };
    try {
        document.addEventListener('tm-webdiag:versions:request:v1', event => {
            if (typeof event.detail !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(event.detail)) return;
            document.dispatchEvent(new CustomEvent('tm-webdiag:versions:response:v1', {
                detail: JSON.stringify({ request: event.detail, ...record, control })
            }));
        });
    } catch (_) { /* Diagnostics must never prevent the script from running. */ }
    return { enabled, read, save, choice, identity, validId, protectedId, fresh };
})({"name":"Image Text OCR","version":"2026-12-26_1.0.34","namespace":"https://github.com/ChrisTorng/TampermonkeyScripts","bundledIn":null});
if (!tmWebdiagControl.enabled) return;
// END TM SCRIPT VERSION REGISTRY

(function () {
    'use strict';

    // Legacy OCR model blobs were stored in GM storage, which can be loaded
    // during userscript injection on every page. Remove only that obsolete key.
    // Keep model bytes in Tesseract's normal site-local IndexedDB cache instead.
    function removeLegacyModel() {
        try {
            const key = 'tm-ocr-model-eng-best-int-1.0.0-gzip-v1';
            if (typeof GM_listValues === 'function' && typeof GM_deleteValue === 'function'
                && GM_listValues().includes(key)) GM_deleteValue(key);
        } catch (_) { /* Storage cleanup must not prevent page initialization. */ }
    }

    const MAX_EDGE = 3200;
    const MAX_PIXELS = 8000000;
    const MAX_BYTES = 20 * 1024 * 1024;
    const IDLE_MS = 60000;

    // Reconstruct physical lines from word boxes before restoring paragraphs.
    // Tesseract sparse-text mode can return one block per line, or mix columns.
    function ocrWords(data) {
        const words = [];
        function add(text, b, confidence) {
            if (!text?.trim() || !b || ![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)
                || b.x1 <= b.x0 || b.y1 <= b.y0) return;
            words.push({ text: text.trim(), x: b.x0, right: b.x1, y: b.y0,
                bottom: b.y1, h: b.y1-b.y0, confidence });
        }
        for (const block of data.blocks || []) {
            for (const para of block.paragraphs || []) {
                if (!para.lines?.length) add(para.text, para.bbox, para.confidence);
                else for (const line of para.lines) {
                    if (line.words?.length) for (const w of line.words) add(w.text,w.bbox,w.confidence);
                    else add(line.text,line.bbox,line.confidence);
                }
            }
        }
        return words;
    }

    function readingColumns(data, width) {
        const words = data.positionedWords || ocrWords(data);
        if (!words.length) return [{ heading: '', paragraphs: (data.text || '').trim()
            .split(/\n\s*\n/).map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean) }];
        const hs = words.map(w=>w.h).sort((a,b)=>a-b);
        const h = hs[Math.floor(hs.length/2)];
        function lines(ws) {
            const rows=[];
            for (const w of [...ws].sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2)||a.x-b.x)) {
                const row=rows[rows.length-1];
                if (row && Math.abs(w.y+w.h/2-row.center)<=h*.55) row.words.push(w);
                else rows.push({center:w.y+w.h/2,words:[w]});
            }
            return rows.map(row=>{
                const a=row.words.sort((a,b)=>a.x-b.x);
                let text=a.map(w=>w.text).join(' ');
                // OCR occasionally drops the dot after an isolated list number.
                if(a.length>1 && /^\d{1,2}$/.test(a[0].text) &&
                    /^[A-Z]/.test(a[1].text) && a[1].x-a[0].right>=h*.45) {
                    text=a[0].text+'. '+a.slice(1).map(w=>w.text).join(' ');
                }
                text=text.replace(/^(\d+)\s+([.)])\s*/, '$1$2 ');
                return {text,words:a,x:a[0].x,
                    right:Math.max(...a.map(w=>w.right)),y:Math.min(...a.map(w=>w.y)),
                    bottom:Math.max(...a.map(w=>w.bottom))};
            });
        }
        // A sustained central gutter with text on both sides on several rows
        // is evidence of independent columns. Never interleave their reading order.
        const physical=lines(words);
        let best=null;
        for(let cut=width*.32;cut<=width*.68;cut+=Math.max(2,width*.01)){
            const crossing=words.filter(w=>w.x<cut && w.right>cut);
            if(crossing.length) continue;
            const left=words.filter(w=>w.right<=cut),right=words.filter(w=>w.x>=cut);
            if(left.length<4||right.length<4) continue;
            const gap=Math.min(...right.map(w=>w.x))-Math.max(...left.map(w=>w.right));
            if(gap<Math.max(h*.65,width*.012))continue;
            const a=lines(left),b=lines(right);
            if(a.length<3||b.length<3)continue;
            const overlap=a.filter(l=>b.some(r=>Math.abs(l.y-r.y)<h*1.5)).length;
            if(overlap<2)continue;
            const score=gap+Math.min(a.length,b.length)*h*.15;
            if(!best||score>best.score)best={score,groups:[a,b]};
        }
        const numbered=/^\s*\d{1,3}\s*[.)](?:\s|$)/;
        function paragraphs(rows) {
            const out=[];let heading='',current='',previous;
            const firstNumber=rows.findIndex(r=>numbered.test(r.text));
            if(firstNumber===1 && rows[0].text.length<120) {
                heading=rows[0].text;rows=rows.slice(1);
            }
            for(const row of rows){
                const text=row.text.replace(/^(\d+)\s+([.)])\s*/, '$1$2 ').trim();
                const isNew=numbered.test(text)||!previous||row.y-previous.bottom>h*1.15;
                if(isNew&&current){out.push(current);current='';}
                if(current.endsWith('-') && /^[a-z]/.test(text))current=current.slice(0,-1)+text;
                else current+=(current?' ':'')+text;
                previous=row;
            }
            if(current)out.push(current);
            return {heading,paragraphs:out};
        }
        if(best)return best.groups.map(paragraphs);
        // Full-width titles and scale labels can conceal a local gutter.
        // Separate vertically spaced bands, then look for non-crossing gaps
        // inside each band. Keep a numeric scale together and keep wrapped
        // prose together unless the geometry supports distinct text regions.
        const bands=[];
        for(const row of physical){
            const band=bands[bands.length-1];
            if(!band||row.y-band.bottom>h*1.15)bands.push({rows:[row],bottom:row.bottom});
            else {band.rows.push(row);band.bottom=Math.max(band.bottom,row.bottom);}
        }
        function regions(rows){
            const ws=rows.flatMap(row=>row.words);
            if(ws.every(w=>/^\d+$/.test(w.text)))return [rows];
            const ordered=[...ws].sort((a,b)=>a.x-b.x);
            const cuts=[];
            let right=ordered[0].right;
            for(let i=1;i<ordered.length;i++){
                const next=ordered[i];
                const gap=next.x-right;
                if(gap>=Math.max(h*1.2,width*.012))cuts.push({i,gap});
                right=Math.max(right,next.right);
            }
            if(!cuts.length)return [rows];
            // Check adjacent regions rather than requiring a page-wide gutter.
            // At least one wrapped side or a very wide gap must support a cut.
            const groups=[];let start=0;
            for(let k=0;k<cuts.length;k++){
                const {i,gap}=cuts[k];
                const a=lines(ordered.slice(start,i));
                const b=lines(ordered.slice(i,cuts[k+1]?.i||ordered.length));
                const sameRow=a.some(l=>b.some(r=>l.y<=r.bottom+h*.55&&r.y<=l.bottom+h*.55));
                if(sameRow&&(a.length>1||b.length>1||gap>=h*3)){
                    groups.push(a);start=i;
                }
            }
            if(!groups.length)return [rows];
            groups.push(lines(ordered.slice(start)));
            return groups;
        }
        const local=bands.map(band=>regions(band.rows));
        if(local.every(groups=>groups.length===1))return [paragraphs(physical)];
        // Mixed-width layouts read from top to bottom, then left to right
        // within a band. Emit distinct DOM paragraphs for native translation.
        return [{heading:'',paragraphs:local.flatMap(groups=>groups.flatMap(rows=>{
            const part=paragraphs(rows);
            return [part.heading,...part.paragraphs].filter(Boolean);
        }))}];
    }

    // Detect repeated glyph-sized, contrasting components on common baselines.
    // Test both dark and light text against an adaptive local background.
    // A photograph's edges alone are not sufficient evidence of text.
    function photoLike(rgba, width, height) {
        const n=width*height, gray=new Uint8Array(n), stride=width+1;
        const sum=new Uint32Array(stride*(height+1));
        for(let y=0;y<height;y++){
            let row=0;
            for(let x=0;x<width;x++){
                const i=y*width+x,k=i*4;
                gray[i]=(rgba[k]*3+rgba[k+1]*6+rgba[k+2])/10;
                row+=gray[i];sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;
            }
        }
        const radius=Math.max(5,Math.round(Math.min(width,height)*.035));
        for(const polarity of [-1,1]){
            const mask=new Uint8Array(n),q=new Int32Array(n),glyphs=[];
            for(let y=0;y<height;y++)for(let x=0;x<width;x++){
                const x0=Math.max(0,x-radius),x1=Math.min(width,x+radius+1);
                const y0=Math.max(0,y-radius),y1=Math.min(height,y+radius+1);
                const avg=(sum[y1*stride+x1]-sum[y1*stride+x0]-sum[y0*stride+x1]+sum[y0*stride+x0])/((x1-x0)*(y1-y0));
                if(polarity*(gray[y*width+x]-avg)>30)mask[y*width+x]=1;
            }
            for(let i=0;i<n;i++){
                if(!mask[i])continue;
                let head=0,tail=1,x0=width,x1=0,y0=height,y1=0;q[0]=i;mask[i]=0;
                while(head<tail){
                    const k=q[head++],x=k%width,y=Math.floor(k/width);
                    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
                    for(let yy=Math.max(0,y-1);yy<=Math.min(height-1,y+1);yy++)
                        for(let xx=Math.max(0,x-1);xx<=Math.min(width-1,x+1);xx++){
                            const j=yy*width+xx;if(mask[j]){mask[j]=0;q[tail++]=j;}
                        }
                }
                const w=x1-x0+1,h=y1-y0+1,fill=tail/(w*h);
                if(h>=4&&h<=Math.max(14,height*.14)&&w>=2&&w<=h*2.2&&fill>=.12&&fill<=.94&&tail>=5)
                    glyphs.push({x:x0,right:x1,y:y0,bottom:y1,h});
            }
            if(glyphs.length<7)continue;
            // Bucket by baseline, allowing the small height differences of
            // real letters. Require a run of nearby similarly sized glyphs.
            const rows=[];
            for(const g of glyphs.sort((a,b)=>a.bottom-b.bottom||a.x-b.x)){
                const row=rows[rows.length-1];
                if(row&&Math.abs(g.bottom-row.bottom)<=Math.max(2,row.h*.25)&&g.h>=row.h*.5&&g.h<=row.h*2)
                    row.glyphs.push(g);
                else rows.push({bottom:g.bottom,h:g.h,glyphs:[g]});
            }
            let textRows=0;
            for(const row of rows){
                let count=0,maxRun=0,previous;
                for(const g of row.glyphs.sort((a,b)=>a.x-b.x)){
                    if(!previous||g.x-previous.right>row.h*2.8)count=0;
                    count++;maxRun=Math.max(maxRun,count);previous=g;
                }
                if(maxRun>=12)return false;
                if(maxRun>=6)textRows++;
            }
            if(textRows>=2)return false;
        }
        return true;
    }

    function hasRecognizedText(data) {
        const text=String(data.text||'');
        const words=text.match(/[A-Za-z]{2,}/g)||[];
        return words.length>=3&&words.join('').length>=10
            &&(!Number.isFinite(data.confidence)||data.confidence>=35);
    }

    // Look for sizeable unrecognized gaps, both between text lines and in
    // sparsely read side columns. Candidate geometry is in first-pass pixels.
    function recoveryCandidates(words, width, height) {
        if (width < 220 || height < 220) return [];
        const out=[], padding=Math.min(18,Math.round(height*.025));
        const minBand=Math.max(54,Math.min(145,height*.12));
        function gaps(x,w,present) {
            const ranges=present.map(({y,bottom})=>[Math.max(0,y-padding),Math.min(height,bottom+padding)])
                .filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);
            let cursor=0;
            function add(end) {
                if(end-cursor<minBand)return;
                const span=end-cursor;
                const parts=Math.max(1,Math.ceil(span/(height*.57)));
                for(let part=0;part<parts;part++){
                    const y=Math.max(0,Math.round(cursor+part*span/parts-padding/2));
                    const bottom=Math.min(height,Math.round(cursor+(part+1)*span/parts+padding/2));
                    out.push({x,y,w,h:bottom-y});
                }
            }
            for(const [a,b] of ranges){add(a);cursor=Math.max(cursor,b);}
            add(height);
        }
        gaps(0,width,words);
        if(width>=560 && words.length){
            const edge=Math.round(width*.52);
            gaps(0,edge,words.filter(w=>w.x<edge&&w.right>0));
            gaps(width-edge,edge,words.filter(w=>w.right>width-edge&&w.x<width));
        }
        return out;
    }

    // Score local mixed-polarity strokes on a small readback. Continuous
    // gradients, backgrounds and isolated dividers are weak candidates.
    function regionEvidence(rgba, width, height, bounds) {
        const x0=Math.max(1,Math.floor(bounds.x)), y0=Math.max(0,Math.floor(bounds.y));
        const x1=Math.min(width,Math.ceil(bounds.x+bounds.w)), y1=Math.min(height,Math.ceil(bounds.y+bounds.h));
        const brightness=i=>(rgba[i]*3+rgba[i+1]*6+rgba[i+2])/10;
        let rows=0, best=0, active=0;
        for(let y=y0;y<y1;y++){
            let up=0,down=0,previous=brightness((y*width+x0-1)*4);
            for(let x=x0;x<x1;x++){
                const gray=brightness((y*width+x)*4),delta=gray-previous;
                if(delta>=5)up++;
                else if(delta<=-5)down++;
                previous=gray;
            }
            const paired=Math.min(up,down);
            if(paired>=4&&paired<(x1-x0)*.38){rows++;active+=paired;best=Math.max(best,paired);}
        }
        return rows>=3?best+Math.sqrt(active):0;
    }

    function intersect(a,b){
        return Math.max(0,Math.min(a.right,b.right)-Math.max(a.x,b.x))*
            Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y));
    }

    // Bring supplemental word boxes back into the original coordinate system.
    // An overlapping result never replaces the primary OCR's existing words.
    function combineRecoveredWords(existing, data, region, tileWidth, tileHeight) {
        const result=[...existing], source=ocrWords(data);
        const bins=new Map(),step=32;
        function visit(word,fn) {
            for(let i=Math.floor(word.y/step);i<=Math.floor(word.bottom/step);i++)if(fn(i))return true;
            return false;
        }
        function index(word) {
            visit(word,i=>{
                if(!bins.has(i))bins.set(i,[]);
                bins.get(i).push(word);
                return false;
            });
        }
        for(const word of result)index(word);
        const good=source.filter(w=>w.confidence>=40&&/[A-Za-z]{2}/.test(w.text));
        if(good.length<3||good.map(w=>w.text).join('').length<10)return result;
        const x=tileWidth/region.w, y=tileHeight/region.h;
        for(const word of source){
            if(!Number.isFinite(word.confidence)||word.confidence<40)continue;
            const box={...word,x:region.x+word.x/x,right:region.x+word.right/x,
                y:region.y+word.y/y,bottom:region.y+word.bottom/y,h:word.h/y};
            const area=(box.right-box.x)*box.h;
            if(visit(box,i=>bins.get(i)?.some(other=>intersect(box,other)>=.35*Math.min(area,(other.right-other.x)*other.h))))continue;
            result.push(box);index(box);
        }
        return result;
    }

    function scaledSize(width, height) {
        const scale = Math.min(1, MAX_EDGE / Math.max(width, height),
            Math.sqrt(MAX_PIXELS / (width * height)));
        return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
    }

    if (typeof document === 'undefined' && typeof module !== 'undefined') {
        module.exports = { readingColumns, scaledSize, photoLike, hasRecognizedText, ocrWords,
            recoveryCandidates, regionEvidence, combineRecoveredWords };
        return;
    }
    const directImageDocument = /^image\/(?:jpeg|png|webp|gif|avif|bmp|tiff|x-icon|vnd\.microsoft\.icon)$/i.test(document.contentType);
    if (window.top !== window.self || (!directImageDocument && document.contentType !== 'text/html')) return;
    // The native image viewer has no source language. OCR uses the English
    // model; identify that source so the browser can offer its own translation.
    if (directImageDocument && document.documentElement && !document.documentElement.lang)
        document.documentElement.lang = 'en';
    // The old key is already removed by the bundle migration; do not enumerate
    // every GM value on ordinary page loads. Standalone cleanup is on OCR request.
    // The bundle starts early; OCR UI waits for the body. The standalone and
    // bundled entry points share a DOM guard to prevent double initialization.
    function init() {
    if (!document.body || document.getElementById('tm-image-ocr-all') || document.getElementById('tm-image-ocr-style')) return;
    // BEGIN SHARED FLOATING MENU
    // Shared floating menu source. Run `node scripts/sync-floating-menu.js` after editing.
    const FLOATING_MENU_ID = 'tm-shared-floating-menu';
    const FLOATING_MENU_STORAGE = 'tm-floating-menu-v1:' + window.location.hostname.toLowerCase();
    const FLOATING_MENU_DEFAULT_RIGHT_GAP = 7; // Scroll indicator width (6px) + right inset (1px).
    const FLOATING_MENU_ORDER = ['archive', 'mobile', 'dark', 'translate', 'image-ocr', 'image-ocr-select'];

    function floatingMenuSettings() {
        try {
            return JSON.parse(window.localStorage.getItem(FLOATING_MENU_STORAGE)) || {};
        } catch (_) {
            return {};
        }
    }

    function floatingMenuSave(settings) {
        try {
            window.localStorage.setItem(FLOATING_MENU_STORAGE, JSON.stringify(settings));
        } catch (_) {
            // The menu still works when site storage is unavailable.
        }
    }

    function floatingMenuForbiddenHost() {
        const host = window.location.hostname.toLowerCase();
        return host === 'christorng.idv.tw' || host.endsWith('.christorng.idv.tw');
    }

    function floatingMenuFolderPath() {
        const path = window.location.pathname || '/';
        if (path.endsWith('/')) return path;
        return path.slice(0, path.lastIndexOf('/') + 1) || '/';
    }

    function floatingMenuPageKey() {
        return `${window.location.pathname}${window.location.search}`;
    }

    function floatingMenuDisabled() {
        const settings = floatingMenuSettings();
        return floatingMenuForbiddenHost()
            || settings.disabled === true
            || settings.disabledDomain === true
            || (settings.disabledPaths || []).includes(floatingMenuFolderPath())
            || (settings.disabledPages || []).includes(floatingMenuPageKey());
    }

    function floatingMenuCollapse(root) {
        root.setAttribute('data-floating-expanded', 'false');
        const dialog = root.querySelector('[data-floating-dialog]');
        if (dialog) dialog.hidden = true;
        floatingMenuRender(root);
    }

    // visualViewport.scale includes Edge's automatic shrink-to-fit, not only a pinch.
    // Inverse-scaling this menu alone preserves its normal 38 x 32 CSS-pixel
    // apparent size without changing the page viewport, text, or layout.
    function floatingMenuViewportScale() {
        const scale = window.visualViewport && window.visualViewport.scale;
        return Number.isFinite(scale) && scale > 0 ? scale : 1;
    }

    function floatingMenuPositionDialog(root) {
        const dialog = root.querySelector('[data-floating-dialog]');
        if (!dialog || dialog.hidden) return;
        const viewport = window.visualViewport;
        const viewportLeft = viewport ? viewport.offsetLeft : 0;
        const viewportWidth = viewport ? viewport.width : window.innerWidth;
        const inverseScale = 1 / floatingMenuViewportScale();
        // Account for the parent's transform when keeping the settings panel
        // within the visible viewport. Its own readable size remains <= 290px.
        const width = Math.max(1, Math.min(290, viewportWidth / inverseScale - 24));
        const renderedWidth = width * inverseScale;
        const margin = 12 * inverseScale;
        const rect = root.getBoundingClientRect();
        const left = Math.max(viewportLeft + margin,
            Math.min(rect.right - renderedWidth,
                viewportLeft + viewportWidth - renderedWidth - margin));
        dialog.style.setProperty('width', `${width}px`, 'important');
        dialog.style.setProperty('left', `${(left - rect.left) / inverseScale}px`, 'important');
        dialog.style.setProperty('right', 'auto', 'important');
    }

    function floatingMenuRender(root) {
        const toggle = root.querySelector('[data-floating-toggle]');
        const close = root.querySelector('[data-floating-close]');
        const dialog = root.querySelector('[data-floating-dialog]');
        const currentButtons = Array.from(root.querySelectorAll('[data-floating-tool]'));
        const buttons = [...currentButtons].sort((a, b) => FLOATING_MENU_ORDER.indexOf(a.getAttribute('data-floating-tool')) - FLOATING_MENU_ORDER.indexOf(b.getAttribute('data-floating-tool')));
        if (buttons.some((button, index) => button !== currentButtons[index])) {
            buttons.forEach((button) => {
                root.removeChild(button);
                root.appendChild(button);
            });
        }
        const available = buttons.some((button) => button.getAttribute('data-floating-available') === 'true');
        root.hidden = !available;
        const expanded = root.getAttribute('data-floating-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(expanded));
        close.hidden = !expanded || !dialog.hidden;
        buttons.forEach((button) => {
            button.hidden = !expanded || !dialog.hidden || button.getAttribute('data-floating-available') !== 'true';
        });
        floatingMenuPositionDialog(root);
    }

    function floatingMenuRoot() {
        let root = document.getElementById(FLOATING_MENU_ID);
        if (root) {
            return root;
        }
        const style = document.createElement('style');
        style.id = FLOATING_MENU_ID + '-style';
        style.textContent = `
            #${FLOATING_MENU_ID} { position: absolute !important; top: 70px !important; right: ${FLOATING_MENU_DEFAULT_RIGHT_GAP}px !important; left: auto !important; z-index: 2147483647 !important; width: 38px !important; display: flex !important; flex-direction: column !important; align-items: center !important; gap: 4px !important; margin: 0 !important; padding: 0 !important; }
            #${FLOATING_MENU_ID}[hidden], #${FLOATING_MENU_ID} button[hidden], #${FLOATING_MENU_ID} [data-floating-dialog][hidden] { display: none !important; }
            #${FLOATING_MENU_ID} button { appearance: none !important; display: block !important; box-sizing: border-box !important; width: 38px !important; min-width: 38px !important; max-width: 38px !important; height: 32px !important; min-height: 32px !important; margin: 0 !important; padding: 0 !important; border: 0 !important; border-radius: 5px !important; box-shadow: 0 2px 6px rgba(0,0,0,.25) !important; background: rgba(0,0,0,.55) !important; color: #f0f0f0 !important; font: 600 15px/32px system-ui,sans-serif !important; text-align: center !important; cursor: pointer !important; opacity: 1 !important; user-select: none !important; touch-action: none !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"] { background: rgba(34,139,34,.85) !important; color: white !important; }
            #${FLOATING_MENU_ID} button, #${FLOATING_MENU_ID} button:hover, #${FLOATING_MENU_ID} button:focus, #${FLOATING_MENU_ID} button:active { text-decoration: none !important; outline: none !important; outline-offset: 0 !important; -webkit-tap-highlight-color: transparent !important; }
            #${FLOATING_MENU_ID} button:focus-visible { box-shadow: inset 0 0 0 1px rgba(240,240,240,.8), 0 2px 6px rgba(0,0,0,.25) !important; }
            #${FLOATING_MENU_ID} button:hover { background: rgba(0,0,0,.75) !important; }
            #${FLOATING_MENU_ID} button[aria-pressed="true"]:hover { background: rgba(34,139,34,1) !important; }
            #${FLOATING_MENU_ID} [data-floating-close] { position: absolute !important; top: -36px !important; right: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-toggle] { cursor: move !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] { position: absolute !important; top: 0 !important; right: 0 !important; width: min(290px, calc(100vw - 24px)) !important; box-sizing: border-box !important; margin: 0 !important; padding: 14px !important; border: 1px solid #777 !important; border-radius: 9px !important; box-shadow: 0 5px 18px rgba(0,0,0,.4) !important; background: #fff !important; color: #111 !important; font: 15px/1.4 system-ui,sans-serif !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] p { margin: 0 0 10px !important; padding: 0 !important; }
            #${FLOATING_MENU_ID} [data-floating-dialog] button { width: 100% !important; max-width: none !important; margin-top: 7px !important; background: #444 !important; color: #fff !important; }
        `;
        (document.head || document.documentElement).appendChild(style);
        root = document.createElement('div');
        root.id = FLOATING_MENU_ID;
        root.hidden = true;
        root.setAttribute('data-floating-expanded', 'false');
        const close = document.createElement('button');
        close.type = 'button';
        close.textContent = '×';
        close.title = 'Choose where to hide floating tools';
        close.setAttribute('aria-label', close.title);
        close.setAttribute('data-floating-close', 'true');
        close.hidden = true;
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.textContent = '≡';
        toggle.title = 'Floating tools';
        toggle.setAttribute('aria-label', toggle.title);
        toggle.setAttribute('data-floating-toggle', 'true');
        const dialog = document.createElement('div');
        dialog.setAttribute('data-floating-dialog', 'true');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-label', 'Hide floating tools');
        dialog.hidden = true;
        const question = document.createElement('p');
        question.textContent = 'Where should floating tools be hidden?';
        dialog.appendChild(question);
        [
            ['page', 'This page'],
            ['path', 'This folder path'],
            ['domain', 'This entire domain'],
            ['reset', 'Reset floating button position'],
            ['cancel', 'Cancel'],
        ].forEach(([scope, label]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.setAttribute('data-floating-hide-scope', scope);
            dialog.appendChild(button);
        });
        root.appendChild(close);
        root.appendChild(toggle);
        root.appendChild(dialog);
        // Use document coordinates so pinch zoom does not anchor the menu to the visual viewport.
        document.documentElement.appendChild(root);

        const settings = floatingMenuSettings();
        let anchorX = Number.isFinite(settings.x) ? settings.x : null;
        let anchorY = Number.isFinite(settings.y) ? Math.max(0, settings.y) : 70;
        // Fixed positioning prevents the menu from changing document scrollWidth.
        // The visual viewport can differ from the layout viewport on legacy mobile pages.
        const menuWidth = 38;
        // This legacy desktop-width document places CSS-fixed controls outside
        // the visual scrolling viewport on Android Edge. Use a bounded document
        // position for it; other sites retain their existing fixed behavior.
        const documentDock = /(^|\.)openssh\.org$/i.test(location.hostname)
            && location.pathname === '/releasenotes.html';
        const layoutWidth = () => Math.max(menuWidth, Math.min(
            window.innerWidth || menuWidth,
            document.documentElement.clientWidth || window.innerWidth || menuWidth));
        const visualBounds = () => {
            const viewport = window.visualViewport;
            return {
                left: viewport ? viewport.offsetLeft : 0,
                top: viewport ? viewport.offsetTop : 0,
                width: Math.max(menuWidth, viewport ? viewport.width : layoutWidth()),
            };
        };
        // Reserve the same apparent width as the scroll marker even on auto-fit pages.
        // Only the default uses this gap; saved/dragged positions still use clampX.
        const defaultX = (viewport) => viewport.width - menuWidth
            - FLOATING_MENU_DEFAULT_RIGHT_GAP / floatingMenuViewportScale();
        const clampX = (x) => {
            const viewport = visualBounds();
            // A transformed menu grows left from its right edge; keep the
            // enlarged hit target visible when a saved position is near x=0.
            const visibleWidth = Math.min(viewport.width,
                menuWidth / floatingMenuViewportScale());
            return Math.max(viewport.left + visibleWidth - menuWidth,
                Math.min(x, viewport.left + viewport.width - menuWidth));
        };
        const scrollX = () => Math.max(0, window.scrollX || 0);
        // Older pages and mobile browser engines can scroll through body/html
        // while window.scrollY remains zero; read all root-scroller representations.
        const scrollY = () => {
            const viewport = window.visualViewport;
            const viewportPageScroll = viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop - (viewport.offsetTop || 0) : 0;
            return Math.max(0, window.scrollY || 0,
                document.scrollingElement ? document.scrollingElement.scrollTop || 0 : 0,
                document.documentElement.scrollTop || 0,
                document.body ? document.body.scrollTop || 0 : 0,
                viewportPageScroll);
        };
        // Capture an overflow ceiling before moving the menu. Never let the
        // absolutely-positioned handle enlarge the document and then chase it.
        const unzoomedDocumentWidth = Math.max(
            layoutWidth(), document.documentElement.scrollWidth || 0);
        const pageTop = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollY(), viewport && Number.isFinite(viewport.pageTop)
                ? viewport.pageTop : 0);
        };
        const pageLeft = () => {
            const viewport = window.visualViewport;
            return Math.max(scrollX(), viewport && Number.isFinite(viewport.pageLeft)
                ? viewport.pageLeft : 0);
        };
        const dockX = () => {
            const viewport = visualBounds();
            const relativeX = anchorX === null ? defaultX(viewport) : anchorX;
            return Math.max(0, Math.min(
                pageLeft() + Math.max(0, Math.min(relativeX, viewport.width - menuWidth)),
                unzoomedDocumentWidth - menuWidth));
        };
        let documentY = anchorY;
        let previousScrollY = scrollY();
        // A scale change alone is NOT a pinch gesture. Legacy desktop-width pages
        // (e.g. OpenSSH on Android) can auto-refit after load/translation or when
        // the browser toolbar moves, which previously froze the vertical menu.
        let normalScale = window.visualViewport ? window.visualViewport.scale : 1;
        let pinchGestureArmed = false;
        const zoomed = () => {
            if (!window.visualViewport) return false;
            const current = window.visualViewport.scale;
            if (!pinchAnchored && !pinchGestureArmed) normalScale = current;
            return (pinchAnchored || pinchGestureArmed) && current > normalScale * 1.01;
        };
        document.addEventListener('touchstart', (event) => {
            if (!pinchAnchored && event.touches && event.touches.length >= 2) {
                normalScale = window.visualViewport ? window.visualViewport.scale : 1;
                pinchGestureArmed = true;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchend', (event) => {
            if (!pinchAnchored && (!event.touches || event.touches.length < 2)) {
                pinchGestureArmed = false;
            }
        }, { capture: true, passive: true });
        document.addEventListener('touchcancel', () => {
            if (!pinchAnchored) pinchGestureArmed = false;
        }, { capture: true, passive: true });
        const scaleControlOnly = () => {
            const inverseScale = 1 / floatingMenuViewportScale();
            if (Math.abs(inverseScale - 1) < 0.01) {
                root.style.removeProperty('transform');
                root.style.removeProperty('transform-origin');
            } else {
                root.style.setProperty('transform', `scale(${inverseScale})`, 'important');
                root.style.setProperty('transform-origin', 'top right', 'important');
            }
        };
        const place = (x, y, fixed) => {
            root.style.setProperty('position', fixed ? 'fixed' : 'absolute', 'important');
            root.style.setProperty('left', `${x}px`, 'important');
            root.style.setProperty('top', `${y}px`, 'important');
            root.style.setProperty('right', 'auto', 'important');
            scaleControlOnly();
            floatingMenuPositionDialog(root);
        };
        let pinchAnchored = false;
        const position = () => {
            if (dragging) return;
            if (zoomed()) {
                if (!pinchAnchored) {
                    // Freeze the document position when pinch-zoom starts. Switching
                    // from fixed to absolute stops following the visual viewport.
                    if (!documentDock) {
                        const documentWidth = Math.max(unzoomedDocumentWidth, layoutWidth(), document.documentElement.scrollWidth || 0);
                        const x = Math.max(0, Math.min(scrollX() + parseFloat(root.style.left), documentWidth - menuWidth));
                        place(x, scrollY() + parseFloat(root.style.top), false);
                    }
                    pinchAnchored = true;
                }
                // Preserve existing document anchoring during a pinch; resize
                // only the menu and its child controls, never the webpage.
                scaleControlOnly();
                floatingMenuPositionDialog(root);
                return;
            }
            if (pinchAnchored) {
                pinchAnchored = false;
                pinchGestureArmed = false;
                previousScrollY = scrollY();
            }
            const currentScrollY = scrollY();
            // A temporary placement returns smoothly to the saved clearance on the way up.
            if (currentScrollY < previousScrollY && previousScrollY > 0) {
                documentY = anchorY + (documentY - anchorY) * currentScrollY / previousScrollY;
            }
            if (currentScrollY >= Math.max(documentY, anchorY)) documentY = anchorY;
            previousScrollY = currentScrollY;
            const viewport = visualBounds();
            const x = anchorX === null ? defaultX(viewport) : anchorX;
            // CSS position:fixed uses the layout viewport's top. Adding
            // visualViewport.offsetTop here double-counts mobile viewport
            // panning on desktop-width pages, leaving the handle far below
            // the top until translation changes the page's reflow.
            if (documentDock) {
                place(dockX(), Math.max(documentY, pageTop()), false);
            } else {
                place(clampX(viewport.left + x),
                    Math.max(documentY, currentScrollY) - currentScrollY, true);
            }
        };

        let dragging = false;
        let moved = false;
        let startX = 0;
        let startY = 0;
        let originX = 0;
        let originY = 0;
        // Start inside the visual viewport without contributing to page overflow.
        const viewport = visualBounds();
        if (documentDock) {
            place(dockX(), Math.max(anchorY, pageTop()), false);
        } else {
            place(clampX(viewport.left + (anchorX === null ? defaultX(viewport) : anchorX)),
                Math.max(anchorY - scrollY(), 0), true);
        }
        window.addEventListener('scroll', position, { passive: true });
        // Capture scroll on body/html in browsers that don't forward it to window.
        document.addEventListener('scroll', position, { capture: true, passive: true });
        window.addEventListener('resize', position);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', position);
            window.visualViewport.addEventListener('scroll', position);
        }
        const pointer = (event) => event.touches ? event.touches[0] : event;
        const onMove = (event) => {
            if (!dragging) return;
            if (event.touches && event.touches.length !== 1) {
                dragging = false;
                moved = false;
                return;
            }
            const point = pointer(event);
            if (!moved && Math.abs(point.clientX - startX) < 3 && Math.abs(point.clientY - startY) < 3) return;
            moved = true;
            event.preventDefault();
            const x = clampX(originX + point.clientX - startX);
            const y = Math.max(0,
                Math.min(originY + point.clientY - startY,
                    (window.visualViewport ? window.visualViewport.height : window.innerHeight) - 32));
            if (documentDock) {
                const documentX = Math.max(0, Math.min(pageLeft() + x - visualBounds().left,
                    unzoomedDocumentWidth - menuWidth));
                place(documentX, pageTop() + y, false);
            } else {
                place(x, y, true);
            }
        };
        const onEnd = () => {
            if (!dragging) return;
            dragging = false;
            if (moved) {
                const next = floatingMenuSettings();
                anchorX = parseFloat(root.style.left) - (documentDock ? pageLeft() : visualBounds().left);
                documentY = parseFloat(root.style.top) + (documentDock ? 0 : scrollY());
                previousScrollY = scrollY();
                // Only a drag at page top changes the persistent top clearance.
                if (previousScrollY === 0) anchorY = documentY;
                next.x = anchorX;
                next.y = anchorY;
                floatingMenuSave(next);
            }
        };
        const onStart = (event) => {
            if (event.touches && event.touches.length !== 1) return;
            if (zoomed() || pinchGestureArmed) return;
            // Mouse/touch-generated mousedown should not steal keyboard focus.
            if (event.type === 'mousedown') event.preventDefault?.();
            const point = pointer(event);
            dragging = true;
            moved = false;
            startX = point.clientX;
            startY = point.clientY;
            originX = parseFloat(root.style.left) - (documentDock ? pageLeft() - visualBounds().left : 0);
            originY = parseFloat(root.style.top) - (documentDock ? pageTop() : 0);
        };
        toggle.addEventListener('mousedown', onStart);
        toggle.addEventListener('touchstart', onStart);
        document.addEventListener('mousemove', onMove);
        document.addEventListener('touchmove', onMove);
        document.addEventListener('mouseup', onEnd);
        document.addEventListener('touchend', onEnd);
        document.addEventListener('touchcancel', () => { dragging = false; moved = false; position(); });
        toggle.addEventListener('click', (event) => {
            event.preventDefault();
            if (moved) { moved = false; return; }
            dialog.hidden = true;
            root.setAttribute('data-floating-expanded', String(root.getAttribute('data-floating-expanded') !== 'true'));
            floatingMenuRender(root);
        });
        document.addEventListener('click', (event) => {
            if (event.composedPath && event.composedPath().includes(root)) return;
            for (let target = event.target; target; target = target.parentNode) {
                if (target === root) return;
            }
            if (root.getAttribute('data-floating-expanded') !== 'true') return;
            floatingMenuCollapse(root);
        }, true);
        close.addEventListener('click', () => {
            dialog.hidden = false;
            floatingMenuRender(root);
        });
        dialog.addEventListener('click', (event) => {
            const scope = event.target.getAttribute && event.target.getAttribute('data-floating-hide-scope');
            if (!scope) return;
            if (scope === 'cancel') {
                dialog.hidden = true;
                floatingMenuRender(root);
                return;
            }
            if (scope === 'reset') {
                const next = floatingMenuSettings();
                delete next.x;
                delete next.y;
                floatingMenuSave(next);
                anchorX = null;
                anchorY = 70;
                documentY = anchorY;
                previousScrollY = scrollY();
                // Reset just the floating position. Reloading would restart
                // browser translation and can disturb the article's layout.
                floatingMenuCollapse(root);
                position();
                return;
            }
            const next = floatingMenuSettings();
            if (scope === 'domain') next.disabledDomain = true;
            if (scope === 'path') next.disabledPaths = [...new Set([...(next.disabledPaths || []), floatingMenuFolderPath()])];
            if (scope === 'page') next.disabledPages = [...new Set([...(next.disabledPages || []), floatingMenuPageKey()])];
            floatingMenuSave(next);
            window.location.reload();
        });
        // Translation and client-side navigation can remove an injected menu
        // after early userscripts register their buttons. Keep those actions alive.
        let observedHtml = document.documentElement;
        const menuObserver = new MutationObserver((records) => {
            const html = document.documentElement;
            if (!html) return;
            if (html !== observedHtml) {
                observedHtml = html;
                menuObserver.observe(html, { childList: true });
            }
            if (!style.isConnected) (document.head || html).appendChild(style);
            if (!root.isConnected) {
                const replacement = document.getElementById(FLOATING_MENU_ID);
                if (replacement && replacement !== root) {
                    Array.from(replacement.querySelectorAll('[data-floating-tool]')).forEach((button) => {
                        const key = button.getAttribute('data-floating-tool');
                        if (!root.querySelector(`[data-floating-tool="${key}"]`)) root.appendChild(button);
                    });
                    replacement.remove();
                }
                html.appendChild(root);
                floatingMenuRender(root);
            }
            let changed = false;
            for (const record of records) {
                if (record.target !== root) continue;
                for (const button of record.removedNodes) {
                    if (button.nodeType !== 1 || !button.hasAttribute('data-floating-tool')
                        || button.isConnected) continue;
                    const key = button.getAttribute('data-floating-tool');
                    if (root.querySelector(`[data-floating-tool="${key}"]`)) continue;
                    root.appendChild(button);
                    changed = true;
                }
            }
            if (changed) floatingMenuRender(root);
        });
        // Observe only structural changes, not all content mutations.
        menuObserver.observe(document, { childList: true });
        menuObserver.observe(observedHtml, { childList: true });
        menuObserver.observe(root, { childList: true });
        return root;
    }

    function registerFloatingButton(key, button, available = true) {
        if (floatingMenuDisabled()) return;
        const root = floatingMenuRoot();
        button.setAttribute('data-floating-tool', key);
        button.setAttribute('data-floating-available', String(available));
        button.addEventListener('click', () => floatingMenuCollapse(
            button.parentNode && button.parentNode.id === FLOATING_MENU_ID ? button.parentNode : root));
        root.appendChild(button);
        floatingMenuRender(root);
    }

    function setFloatingButtonAvailable(button, available) {
        if (!button.parentNode || button.parentNode.id !== FLOATING_MENU_ID) return;
        button.setAttribute('data-floating-available', String(available));
        floatingMenuRender(button.parentNode);
    }

    // BEGIN EDGE SCROLL CONTROLS
    (function installEdgeScrollControls() {
        'use strict';
        if (window.top !== window.self || typeof window.addEventListener !== 'function') return;
        const marker = 'tm-edge-scroll-controls-style';
        function install() {
            const html = document.documentElement;
            if (!html || typeof html.setAttribute !== 'function' || !document.getElementById ||
                document.getElementById(marker)) return;
            const groups = [
                ['up', '#tm-shared-floating-menu[data-floating-expanded="false"]', '#tm-reading-insights:not([data-tm-panel-open="true"])', '#tm-yt-speed-overlay:not(.tm-yt-speed-overlay--fullscreen)'],
                ['down', '#tm-webdiag-host:not([data-open="true"]) #tm-webdiag-toggle', '#auto-open-new-articles-all-toggle', '#tm-hacker-news-comments[style*="position: fixed"]']
            ];
            const style = document.createElement('style');
            style.id = marker;
            const hidden = 'html[data-tm-edge-scroll-hidden="true"]';
            style.textContent = groups.map(([direction, ...selectors]) => {
                const base = selectors.join(', ');
                const targets = selectors.map(s => hidden + ' ' + s);
                const distance = 'var(--tm-edge-scroll-distance, 100dvh)';
                const shift = direction === 'up' ? '0 calc(-1 * ' + distance + ')' :
                    '0 ' + distance;
                return base + ' { transition: translate 220ms ease, visibility 0s, color 160ms ease !important; }\n' +
                    targets.join(', ') + ' { translate: ' + shift + ' !important; visibility: hidden !important; transition: translate 220ms ease, visibility 0s 220ms !important; pointer-events: none !important; }\n' +
                    targets.map(s => s + ' *').join(', ') + ' { pointer-events: none !important; }';
            }).join('\n') + '\n@media (prefers-reduced-motion: reduce) { ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [s, hidden + ' ' + s]).join(', ') +
                ' { transition: none !important; } }' + ' ' +
                groups.flatMap(g => g.slice(1)).flatMap(s => [
                    'html.tm-fullscreen-game-view-active ' + s,
                    'html:has(#tm-webdiag-host[data-open="true"]) ' + s
                ]).join(', ') + ' { transition: none !important; }';
            html.appendChild(style);
            const viewport = window.visualViewport;
            // A zoomed reader can pan vertically without moving the layout
            // scroller. Track that motion for visibility only; docking is
            // still handled independently in layout viewport coordinates.
            const rootY = () => Math.max(0, window.scrollY || 0,
                document.scrollingElement?.scrollTop || 0, viewport?.pageTop || 0);
            const scale = () => viewport?.scale || 1;
            let lastY = rootY(), direction = 0, travel = 0, isHidden = false;
            let lastScale = scale(), touchingMultiple = false, activeScroller = null;
            const nested = new WeakMap();
            const rootTarget = t => !t || t === window || t === viewport || t === document || t === html ||
                t === document.body || t === document.scrollingElement;
            const mainScroller = t => t && !rootTarget(t) &&
                t.clientHeight >= (window.innerHeight || html.clientHeight || 1) * .65 &&
                t.scrollHeight > t.clientHeight + 8 &&
                !t.closest?.('#tm-shared-floating-menu, #tm-webdiag-host, #tm-reading-insights');
            const setHidden = value => {
                if (value === isHidden) return;
                isHidden = value;
                if (value && document.querySelectorAll) {
                    for (const [edge, ...selectors] of groups) {
                        for (const el of document.querySelectorAll(selectors.join(', '))) {
                            const rect = el.getBoundingClientRect?.();
                            if (!rect) continue;
                            const height = Math.max(window.innerHeight || 0, html.clientHeight || 0);
                            const distance = Math.max(12, edge === 'up' ? rect.bottom + 12 : height - rect.top + 12);
                            el.style?.setProperty('--tm-edge-scroll-distance', distance + 'px');
                        }
                    }
                }
                html.setAttribute('data-tm-edge-scroll-hidden', String(value));
            };
            const resetMotion = () => {
                lastY = rootY();
                lastScale = scale();
                activeScroller = null;
                direction = travel = 0;
            };
            const scroll = event => {
                const target = event?.target;
                let y, previous;
                if (rootTarget(target)) { y = rootY(); previous = lastY; lastY = y; }
                else if (mainScroller(target)) {
                    y = Math.max(0, target.scrollTop || 0);
                    previous = nested.get(target);
                    nested.set(target, y);
                    if (previous === undefined) return;
                } else return;
                // Ignore the pinch itself and the final scale change. A
                // one-finger scroll must work again at the resulting zoom.
                if (touchingMultiple || Math.abs(scale() - lastScale) > 0.001) {
                    resetMotion();
                    return;
                }
                if (y <= 1) { direction = travel = 0; setHidden(false); return; }
                const delta = (y - previous) * scale();
                if (!delta) return;
                const scroller = rootTarget(target) ? document : target;
                const sign = Math.sign(delta);
                if (activeScroller !== scroller || direction !== sign) {
                    activeScroller = scroller;
                    direction = sign;
                    travel = 0;
                }
                travel += Math.abs(delta);
                // A short intentional reversal should reveal the controls
                // without needing to scroll back to the top of the article.
                if (travel >= (sign > 0 ? 12 : 6)) { setHidden(sign > 0); travel = 0; }
            };
            function seedScroller(event) {
                for (let t = event.target; t && !rootTarget(t); t = t.parentElement) {
                    if (mainScroller(t)) { nested.set(t, Math.max(0, t.scrollTop || 0)); break; }
                }
            }
            document.addEventListener('scroll', scroll, { capture: true, passive: true });
            window.addEventListener('scroll', scroll, { passive: true });
            viewport?.addEventListener?.('scroll', scroll, { passive: true });
            document.addEventListener('wheel', seedScroller, { capture: true, passive: true });
            document.addEventListener('touchstart', event => {
                seedScroller(event);
                if (event.touches?.length >= 2) {
                    touchingMultiple = true; resetMotion();
                }
            }, { capture: true, passive: true });
            const endTouch = event => {
                if (touchingMultiple && (!event.touches || event.touches.length < 2)) {
                    touchingMultiple = false; resetMotion();
                }
            };
            document.addEventListener('touchend', endTouch, { capture: true, passive: true });
            document.addEventListener('touchcancel', endTouch, { capture: true, passive: true });
            window.addEventListener('pageshow', () => { resetMotion(); setHidden(false); });
        }
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded', install, { once: true });
    })();
    // END EDGE SCROLL CONTROLS
    // END SHARED FLOATING MENU
    if (floatingMenuDisabled()) return;

    const own = 'data-tm-image-ocr';
    const states = new Map();
    let worker, idleTimer, queue = Promise.resolve(), pending = 0;
    let allOpen=false, selectionOpen=false, activated=false;
    let scanTimer=null, scanGeneration=0;
    const SCAN_BATCH=6;
    const passiveQueue=new Set(), watched=new WeakSet();
    let passiveTimer=null, passiveCount=0, anchorSerial=0;
    const PASSIVE_LIMIT=24;
    const ARTICLE_FIGURE_LIMIT=24;
    const style=document.createElement('style');
    style.id='tm-image-ocr-style';
    style.textContent = [
        'div['+own+'="controls"]{display:flex!important;justify-content:flex-end!important;align-items:center!important;box-sizing:border-box!important;max-width:min(100%,calc(100vw - 12px))!important;margin:0!important;padding:0!important;clear:both!important;}',
        '@supports (right:anchor(right)){div['+own+'="controls"][data-image-anchor]{position:absolute!important;top:anchor(bottom)!important;right:anchor(right)!important;bottom:auto!important;left:auto!important;transform:translateY(-100%)!important;width:max-content!important;max-width:none!important;min-height:0!important;z-index:2!important;pointer-events:none!important;}}',
        'button['+own+'="button"]{pointer-events:auto!important;appearance:none!important;box-sizing:border-box!important;border:0!important;border-radius:5px!important;padding:0!important;width:27px!important;height:24px!important;font:14px/24px system-ui,sans-serif!important;color:#888!important;background:rgba(140,140,140,.12)!important;cursor:pointer!important;opacity:.85!important;flex:none!important;}',
        '['+own+'][hidden]{display:none!important;}',
        'div['+own+'="controls"][data-direct-image]{width:100%!important;--tm-ocr-btn-height:32px;min-height:calc(var(--tm-ocr-btn-height) + 4px)!important;padding-top:4px!important;}',
        '[data-direct-image] > button['+own+'="button"]{width:36px!important;height:32px!important;font-size:17px!important;color:#fff!important;background:rgba(22,22,22,.84)!important;}',
        '@media(pointer:coarse){[data-direct-image]{--tm-ocr-btn-height:calc(40px * var(--tm-ocr-direct-scale,1))!important;}[data-direct-image] > button['+own+'="button"]{width:var(--tm-ocr-btn-height)!important;height:var(--tm-ocr-btn-height)!important;font-size:calc(17px * var(--tm-ocr-direct-scale,1))!important;}}',
        '@supports (right:anchor(right)){body>img:has(+[data-direct-image]){anchor-name:--tm-ocr-direct-image;}div['+own+'="controls"][data-direct-image]{position:absolute!important;position-anchor:--tm-ocr-direct-image;top:calc(anchor(bottom) + 4px);right:anchor(right);width:max-content!important;min-height:0!important;padding:0!important;z-index:2147483638;}div[data-direct-image]+div['+own+'="panel"]{margin-top:40px!important;}@media(pointer:coarse){div[data-direct-image]+div['+own+'="panel"]{margin-top:calc(40px * var(--tm-ocr-direct-scale,1) + 8px)!important;}}}',
        'div['+own+'="panel"]{pointer-events:auto!important;display:block!important;box-sizing:border-box!important;max-width:min(100%,calc(100vw - 12px))!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important;margin:4px 0 10px!important;padding:6px 8px!important;border:2px solid #888!important;border-radius:5px!important;line-height:1.5!important;overflow-wrap:anywhere!important;white-space:normal!important;}',
        // Chromium's mobile image viewer centers the image in a tall shadow
        // container. Anchor the result to the image, not the container bottom.
        '@supports (top:anchor(bottom)){body>img+[data-direct-image]+div['+own+'="panel"]{position:absolute!important;position-anchor:--tm-ocr-direct-image;top:anchor(bottom);left:0;}}',
        'div['+own+'="controls"][data-direct-image]+div['+own+'="panel"]{width:calc(var(--tm-ocr-direct-width,100vw) - 12px * var(--tm-ocr-direct-scale,1))!important;max-width:none!important;border-width:calc(2px * var(--tm-ocr-direct-scale,1))!important;font:calc(16px * var(--tm-ocr-direct-scale,1))/1.5 system-ui,sans-serif!important;padding:calc(6px * var(--tm-ocr-direct-scale,1)) calc(8px * var(--tm-ocr-direct-scale,1))!important;}',
        'div['+own+'="controls"][data-direct-image]+div['+own+'="panel"] ['+own+']{font-size:inherit!important;}',
        'div['+own+'="columns"]{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,17rem),1fr))!important;gap:12px!important;}',
        'div['+own+'="column"]{min-width:0!important;}',
        'div['+own+'="paragraph"]{display:block!important;white-space:normal!important;margin:0 0 .55em!important;text-align:start!important;overflow-wrap:anywhere!important;}'
    ].join('');
    const sourceOf=image=>image.currentSrc||image.src;
    function articleFigure(image) {
        const figure=image.closest('figure');
        return figure?.closest('article,main,[role="main"]') ? figure : null;
    }
    function sufficientDecodedSize(image) {
        if(image.naturalWidth>=160&&image.naturalHeight>=80)return true;
        // Responsive srcset density correction can make a full-size chart
        // report small natural CSS dimensions. Keep the rendered figure
        // eligible without screening tiny avatars or fetching more pixels.
        return image.naturalWidth>=100&&image.naturalHeight>=40&&
            !!articleFigure(image)&&
            !!(image.getAttribute('srcset')||image.closest('picture')?.querySelector('source[srcset]'))&&
            image.width>=100&&image.height>=50;
    }
    function candidate(image) {
        if(!image.isConnected||(image.complete&&!sufficientDecodedSize(image)))return false;
        if(image.closest('header,nav,footer,button,[role="button"],[hidden],#tm-webdiag-host,[data-tm-image-ocr],#tm-shared-floating-menu'))return false;
        const hidden=image.closest('[aria-hidden="true"]');
        if(!hidden)return true;
        // A modal can temporarily aria-hide the entire article (Substack).
        // Keep text-figure controls ready for when the modal closes. Never
        // admit a hidden image/figure itself or a decorative hidden subtree.
        const figure=articleFigure(image);
        return !!figure && hidden!==figure && hidden.contains(figure) && !!hidden.querySelector('article,main,[role="main"]');
    }
    function eligible(image) {
        // A native viewer can shrink an entire chart below thumbnail size.
        // Keep the decoded-size check and relax display size only for that viewer.
        return image.complete && candidate(image) &&
            (directImageDocument || (image.width>=100 && image.height>=50));
    }
    function makeButton(text,title,click) {
        const button=document.createElement('button');
        button.type='button';button.setAttribute('translate','no');
        button.textContent=text;button.title=title;button.setAttribute('aria-label',title);
        button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();click();});
        return button;
    }
    const all=makeButton('圖譯','Recognize text in all loaded images',()=>void toggleAll());
    all.id='tm-image-ocr-all';
    all.title+=' (OCR 1.0.31)';
    const select=makeButton('選圖','Show per-image translation controls without recognizing text',()=>void toggleSelection());
    select.id='tm-image-ocr-select';
    // The normal image buttons return automatically. Passive discovery is
    // bounded, uses only existing readable pixels, and never starts OCR.
    registerFloatingButton('image-ocr',all,true);
    registerFloatingButton('image-ocr-select',select,true);
    function refreshMenu(){
        const update=(button,value)=>{
            const pressed=String(value);
            if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
        };
        update(all,allOpen);update(select,selectionOpen);
    }
    function stateFor(image){
        let state=states.get(image);
        if(!state){state={image,src:'',open:false,busy:false,panel:null,result:null,button:null,controls:null,screened:null,handled:false};states.set(image,state);}
        const src=sourceOf(image);
        if(state.src!==src){
            state.src=src;state.result=null;state.open=false;state.screened=null;state.handled=false;
            state.panel?.remove();state.panel=null;
        }
        return state;
    }
    function label(state,value){if(state.button)state.button.textContent=value;}
    function anchor(image){
        let node=image.closest('picture')||image;
        node=node.closest('a')||node;
        node=node.closest('figure,p')||node;
        // Escape bounded media containers without altering the original crop.
        // Inspect only at control insertion, never during scrolling.
        let target=node;
        for(let parent=node.parentElement;parent&&parent!==document.body&&parent!==document.documentElement;parent=parent.parentElement){
            const css=getComputedStyle(parent);
            // A real scroll container can already expose all of its content.
            // Do not escape it or its ancestors.
            if(/^(auto|scroll)$/.test(css.overflowY)&&
               (css.maxHeight!=='none'||parent.scrollHeight>parent.clientHeight+1))break;
            if(!/^(hidden|clip)$/.test(css.overflowY))continue;
            const specifiedHeight=parent.computedStyleMap?.().get('height')?.toString();
            const fixedClip=specifiedHeight&&specifiedHeight!=='auto';
            if(css.maxHeight!=='none'||parent.scrollHeight>parent.clientHeight+1||fixedClip)target=parent;
        }
        return target;
    }
    function insertControls(state, controls){
        const target=anchor(state.image);
        state.anchor=target;
        // CSS anchors follow the actual image, even inside a grid card or a
        // scrolling dialog. Keep the control outside interactive links.
        if(!directImageDocument&&window.CSS?.supports?.('right:anchor(right)')){
            const name=state.cssAnchor||(state.cssAnchor='--tm-ocr-image-'+(++anchorSerial));
            const existing=getComputedStyle(state.image).anchorName;
            if(!existing?.split(',').map(x=>x.trim()).includes(name))
                state.image.style.setProperty('anchor-name',existing&&existing!=='none'?existing+', '+name:name);
            controls.setAttribute('data-image-anchor','');
            controls.style.setProperty('position-anchor',name);
        }
        const images=target.contains(state.image)?Array.from(target.getElementsByTagName('img')).filter(candidate):[];
        const peers=images.length>1?[...states.values()].filter(other=>other!==state&&other.anchor===target&&other.controls?.isConnected):[];
        // Preserve image order when several controls share a gallery.
        const following=peers.filter(other=>state.image.compareDocumentPosition(other.image)&Node.DOCUMENT_POSITION_FOLLOWING)
            .sort((a,b)=>a.image.compareDocumentPosition(b.image)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1)[0];
        if(following)following.controls.before(controls);
        else{
            let last=target;
            while(last.nextElementSibling?.hasAttribute(own)&&
                  /^(controls|panel)$/.test(last.nextElementSibling.getAttribute(own)))last=last.nextElementSibling;
            last.after(controls);
        }
        if(images.length>1&&!controls.hasAttribute('data-image-anchor')){
            const label=document.createElement('span');
            label.setAttribute('translate','no');
            label.textContent=(images.indexOf(state.image)+1)+'/'+images.length;
            label.style.cssText='font:12px system-ui;opacity:.65;margin-right:4px;';
            controls.prepend(label);
        }
    }
    function prepare(image, passive=false){
        if(!eligible(image))return;
        const state=stateFor(image);
        if(!state.controls?.isConnected){
            const controls=document.createElement('div');controls.setAttribute(own,'controls');
            if(directImageDocument){
                controls.setAttribute('data-direct-image','');
                // Native mobile image viewers may start at a shrink-to-fit scale.
                // Size the touch target once; its position stays CSS-anchored.
                const scale=window.visualViewport?.scale;
                if(scale>0&&scale<1)controls.style.setProperty('--tm-ocr-direct-scale',Math.min(4,1/scale));
            }
            const button=makeButton('譯','Recognize image text',()=>void toggle(state));
            button.setAttribute(own,'button');controls.append(button);
            insertControls(state,controls);state.controls=controls;state.button=button;
            if(state.panel?.isConnected)controls.after(state.panel);
            if(state.open&&state.result)render(state);
        }
        if(passive&&!allOpen&&!selectionOpen&&!state.open&&!state.result&&state.screened===null){
            state.screened=screenPhoto(image);
        }
        if(allOpen&&!state.handled){
            state.handled=true;
            void setOpen(state,true,true);
        }else if(selectionOpen&&!state.open){
            state.controls.hidden=false;
        }else if(!state.result&&!state.open){
            state.controls.hidden=state.screened===true;
        }
    }
    function screenPhoto(image){
        // Unknown (cross-origin, too many images, or failed readback) must
        // stay manually translatable. Never fetch an image on passive visits.
        const caption=image.closest('figure')?.querySelector('figcaption')?.textContent||'';
        if(/\b(slide|screenshot|diagram|table|document|transcript|presentation)\b|投影片|螢幕截圖|表格/i.test(caption))return false;
        try{
            const src=new URL(sourceOf(image),location.href);
            if(/^https?:$/.test(src.protocol)&&src.origin!==location.origin&&!image.crossOrigin)return false;
            // An explicitly decorative, text-labelled link thumbnail uses
            // DOM text for its label and is usually not a document. Skip its
            // pixel readback; the explicit selection mode can still show it.
            const link=image.closest('a[href]');
            if(image.getAttribute('alt')===''&&link&&link.textContent.trim()){
                const css=getComputedStyle(image);
                if(css.position==='absolute'&&css.objectFit==='cover')return true;
            }
            if(passiveCount>=PASSIVE_LIMIT)return false;
            passiveCount++;
            const scale=Math.min(1,480/Math.max(image.naturalWidth,image.naturalHeight));
            const canvas=document.createElement('canvas');
            canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
            canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
            const ctx=canvas.getContext('2d',{willReadFrequently:true});
            ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0,canvas.width,canvas.height);
            return photoLike(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
        }catch(_){return false;}
    }
    function queuePassive(image){
        if(!candidate(image)||!image.complete)return;
        const state=states.get(image);
        if(state?.controls?.isConnected&&state.src===sourceOf(image))return;
        passiveQueue.add(image);
        if(passiveTimer===null)passiveTimer=setTimeout(drainPassive,80);
    }
    function drainPassive(){
        passiveTimer=null;
        const image=passiveQueue.values().next().value;
        if(image){
            passiveQueue.delete(image);
            if(image.isConnected&&eligible(image))prepare(image,true);
        }
        if(passiveQueue.size)passiveTimer=setTimeout(drainPassive,80);
    }
    function startPassive(){
        const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
            for(const entry of entries){
                if(!entry.isIntersecting||!entry.target.complete||!eligible(entry.target))continue;
                observer.unobserve(entry.target);
                watched.delete(entry.target);
                queuePassive(entry.target);
            }
        },{rootMargin:'200px'}):null;
        const watch=image=>{
            if(!candidate(image)||watched.has(image)||passiveQueue.has(image))return;
            const state=states.get(image);
            // Dynamic articles and native translation can replace a figure's
            // siblings without replacing its image. Re-arm only missing controls.
            if(state?.controls?.isConnected&&state.src===sourceOf(image))return;
            if(observer){watched.add(image);observer.observe(image);}
        };
        // Some sites insert an already-decoded image: no load event follows.
        // Coalesce meaningful additions into a sliced live-image scan, rather
        // than traversing every changed subtree inside the observer callback.
        let cursor=0, discoveryTimer=null, dirty=false;
        function prioritizeArticleFigures(){
            // Semantic content figures are a bounded exception to viewport
            // discovery; prepare controls, not OCR, even when IO misses them.
            const images=document.querySelectorAll('article figure img,main figure img,[role="main"] figure img');
            for(let i=0;i<Math.min(images.length,ARTICLE_FIGURE_LIMIT);i++){
                const image=images[i];
                if(candidate(image)&&image.complete)queuePassive(image);
            }
        }
        function scheduleDiscovery(){
            if(discoveryTimer!==null){dirty=true;return;}
            cursor=0;dirty=false;discoveryTimer=setTimeout(discover,160);
        }
        function discover(){
            if(cursor===0)prioritizeArticleFigures();
            const images=document.images,end=Math.min(images.length,cursor+32);
            while(cursor<end){const image=images[cursor++];if(image)watch(image);}
            if(cursor<images.length){discoveryTimer=setTimeout(discover,50);return;}
            discoveryTimer=null;
            if(dirty)scheduleDiscovery();
        }
        discover();
        if(typeof MutationObserver==='function'){
            const ignored='[data-tm-image-ocr],#tm-shared-floating-menu,#tm-webdiag-host,mjx-container';
            new MutationObserver(records=>{
                for(const record of records.slice(0,32)){
                    if(record.target?.closest?.(ignored))continue;
                    if(record.type==='attributes'){
                        if(record.target.querySelector?.('figure img'))scheduleDiscovery();
                        continue;
                    }
                    for(let i=0;i<Math.min(record.removedNodes.length,8);i++){
                        const node=record.removedNodes[i];
                        if(node.nodeType===1&&node.getAttribute?.(own)==='controls'){
                            scheduleDiscovery();return;
                        }
                    }
                    for(let i=0;i<Math.min(record.addedNodes.length,8);i++){
                        const node=record.addedNodes[i];
                        if(node.nodeType===1&&!node.matches?.(ignored)&&
                            (node.matches?.('img,picture,figure')||node.querySelector?.('img'))){scheduleDiscovery();return;}
                    }
                }
            }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-hidden']});
        }
        document.addEventListener('load',event=>{
            const image=event.target;
            if(image?.tagName!=='IMG'||!candidate(image))return;
            if(watched.has(image))observer?.unobserve(image);
            watched.delete(image);
            if(articleFigure(image))queuePassive(image);
            watch(image);
        },true);
    }
    function activate(){
        if(activated)return;
        activated=true;
        (document.head||document.documentElement).append(style);
        // The explicit session may process a late-loading image. Never
        // observe arbitrary mutations, rescan on scroll, or read pixels passively.
        document.addEventListener('load',event=>{
            if(!allOpen&&!selectionOpen)return;
            const image=event.target;
            if(image?.tagName!=='IMG'||!candidate(image))return;
            setTimeout(()=>{if(allOpen||selectionOpen)prepare(image);},30);
        },true);
    }
    function stopScan(){
        scanGeneration++;
        if(scanTimer!==null){clearTimeout(scanTimer);scanTimer=null;}
    }
    function scanOnRequest(){
        stopScan();activate();
        const generation=scanGeneration;
        const images=Array.from(document.images);
        let cursor=0;
        for(const [image,state] of states){
            if(!image.isConnected){state.controls?.remove();state.panel?.remove();states.delete(image);}
        }
        function slice(){
            scanTimer=null;
            if(generation!==scanGeneration||(!allOpen&&!selectionOpen))return;
            const end=Math.min(images.length,cursor+SCAN_BATCH);
            while(cursor<end){
                const image=images[cursor++];
                if(!candidate(image))continue;
                if(allOpen&&image.loading==='lazy')image.loading='eager';
                prepare(image);
            }
            if(cursor<images.length)scanTimer=setTimeout(slice,30);
        }
        scanTimer=setTimeout(slice,0);
    }
    function panelFor(state){
        if(state.panel?.isConnected)return state.panel;
        const panel=document.createElement('div');panel.setAttribute(own,'panel');
        panel.setAttribute('translate','yes');panel.lang='en';panel.hidden=true;
        if(directImageDocument){
            const scale=state.controls.style.getPropertyValue('--tm-ocr-direct-scale');
            if(scale)panel.style.setProperty('--tm-ocr-direct-scale',scale);
            const width=window.visualViewport?.width;
            if(width>0)panel.style.setProperty('--tm-ocr-direct-width',width+'px');
        }
        // The translated text and fallback actions are not a card navigation target.
        panel.addEventListener('click', event => event.stopPropagation());
        state.controls.after(panel);state.panel=panel;return panel;
    }
    // No clipboard access, file access, or uploads on passive page visits.
    // Keep local input attached to the failed image, not a global paste handler.
    function localImageActions(state, panel) {
        const row = document.createElement('div');
        row.setAttribute(own, 'local-input');
        row.setAttribute('translate', 'no');
        row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;';
        const message = document.createElement('div');
        message.setAttribute('role', 'status');
        const expectedSrc = state.src;
        const stillCurrent = () => state.image.isConnected && sourceOf(state.image) === expectedSrc &&
            state.open && state.panel === panel && state.result?.imageError;
        function action(text, callback) {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = text;
            button.style.cssText = 'font:14px system-ui;padding:5px 9px;min-height:32px;cursor:pointer;';
            button.addEventListener('click', event => {
                event.preventDefault(); event.stopPropagation();
                if (!stillCurrent() || state.busy) return;
                callback();
            });
            row.append(button);
        }
        function recognize(blob) {
            if (!stillCurrent() || state.busy) return;
            if (!blob?.size || blob.size > MAX_BYTES || (blob.type && !blob.type.startsWith('image/'))) {
                message.textContent = 'Please choose an image up to 20 MB.';
                return;
            }
            state.automatic = false;
            state.result = null;
            state.panel?.remove();
            state.panel = null;
            void enqueue(state, blob);
        }
        action('Choose image / screenshot', () => {
            // Detached input avoids adding selected file data to the page DOM.
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.addEventListener('change', () => {
                const file = input.files?.[0];
                if (file) recognize(file);
            }, { once: true });
            input.click();
        });
        if (typeof navigator.clipboard?.read === 'function') {
            action('Paste image', async () => {
                try {
                    const items = await navigator.clipboard.read();
                    for (const item of items) {
                        const type = item.types.find(type => type.startsWith('image/'));
                        if (type) { recognize(await item.getType(type)); return; }
                    }
                    if (stillCurrent()) message.textContent = 'No image in clipboard. Choose an image instead.';
                } catch (_) {
                    if (stillCurrent()) message.textContent = 'Clipboard unavailable. Choose an image or screenshot instead.';
                }
            });
        }
        panel.append(row, message);
    }

    // Strict site CSP can block a blob worker's remote importScripts. Use an
    // explicit, separate OCR page on our own origin, without changing the
    // site's policy, uploading the image, or storing it in GM storage.
    function isolatedOcr(state){
        const src=state.src;
        const nonce=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,'0')).join('');
        const address=new URL('https://christorng.idv.tw/TampermonkeyScripts/ImageOCR.html');
        address.hash=new URLSearchParams({id:nonce,origin:location.origin}).toString();
        let popup=null, timer=null, finished=false, ready=false, imageBlob=null, sent=false, width=0;
        const status=value=>{if(state.button)state.button.title='OCR: '+value;};
        function finish(error,data){
            if(finished)return;
            finished=true;clearTimeout(timer);window.removeEventListener('message',receive);
            state.busy=false;label(state,'譯');
            if(!state.image.isConnected||sourceOf(state.image)!==src||!state.open)return;
            state.result=error?{error:'OCR failed: '+error,engineError:true}
                :hasRecognizedText(data)?{columns:readingColumns(data,width)}:{noText:true,columns:[]};
            state.panel?.remove();state.panel=null;render(state);
        }
        function send(){
            if(finished||sent||!ready||!imageBlob||!popup)return;
            sent=true;status('isolated:recognition');
            popup.postMessage({type:'tm-ocr-image-v1',id:nonce,image:imageBlob},address.origin);
            imageBlob=null;
        }
        function receive(event){
            if(event.origin!==address.origin||event.source!==popup||event.data?.id!==nonce)return;
            if(event.data.type==='tm-ocr-ready-v1'){ready=true;send();}
            else if(event.data.type==='tm-ocr-result-v1'&&sent){
                const data=event.data;
                if(data.error)finish(String(data.error).slice(0,500));
                else if(typeof data.text==='string'&&data.text.length<=200000)
                    finish(null,{text:data.text,confidence:Number(data.confidence)});
                else finish('Invalid isolated OCR result');
            }
        }
        window.addEventListener('message',receive);
        try{popup=window.open(address.href,'_blank');}catch(error){finish(error?.message||String(error));return;}
        if(!popup){finish('Popup blocked; allow the OCR helper page');return;}
        state.busy=true;label(state,'…');status('isolated:preparing');
        timer=setTimeout(()=>finish('Isolated OCR timed out or the browser disconnected the tabs'),220000);
        void pixels(state.image,src,status).then(({canvas,width:w})=>{
            width=w;
            canvas.toBlob(blob=>{
                if(finished)return;
                if(!blob||blob.size>MAX_BYTES){finish('Image unavailable or too large');return;}
                imageBlob=blob;send();
            },'image/png');
        }).catch(error=>finish(error?.message||String(error)));
    }
    function isolatedAction(state,panel){
        const button=document.createElement('button');
        button.type='button';button.textContent='另開本機辨識';
        button.title='Run OCR in a separate page; image stays in the browser';
        button.style.cssText='display:block;margin-top:6px;padding:5px 9px;cursor:pointer;';
        button.addEventListener('click',event=>{
            event.preventDefault();event.stopPropagation();
            if(!state.busy&&state.open)isolatedOcr(state);
        });
        panel.append(button);
    }

    async function translateDirectWithReadyModel(state,panel,grid){
        const api=globalThis.Translator;
        const language=navigator.language||'';
        const targetLanguage=/^zh(?:-TW|-HK|-MO|-Hant)(?:-|$)/i.test(language)?'zh-Hant':
            /^zh(?:-|$)/i.test(language)?'zh-Hans':'';
        if(!targetLanguage||typeof api?.availability!=='function')return;
        const options={sourceLanguage:'en',targetLanguage};
        const parts=Array.from(grid.querySelectorAll('strong, ['+own+'="paragraph"]'));
        const original=parts.map(node=>node.textContent);
        if(!original.length||original.length>80||original.join('').length>12000)return;
        const unchanged=()=>state.open&&state.panel===panel&&panel.isConnected&&
            !/^zh(?:-|$)/i.test(document.documentElement.lang)&&
            parts.every((node,index)=>node.isConnected&&node.textContent===original[index]);
        let session;
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),20000);
        try{
            if(await timeout(api.availability(options),3000,'Local translation availability')!=='available'||!unchanged())return;
            session=await api.create({...options,signal:controller.signal});
            const translated=[];
            for(const value of original){
                if(!unchanged())return;
                translated.push(await session.translate(value,{signal:controller.signal}));
            }
            if(!unchanged())return;
            parts.forEach((node,index)=>{node.textContent=translated[index];});
            panel.lang=targetLanguage;panel.setAttribute('translate','no');
        }catch(_){ /* Keep the English DOM available for native browser page translation. */ }
        finally{clearTimeout(timer);try{session?.destroy();}catch(_){}}
    }

    function render(state){
        if(!state.image.isConnected||!state.result||!state.controls?.isConnected)return;
        if(state.result.noText&&state.automatic){state.controls.hidden=true;state.panel?.remove();state.panel=null;return;}
        state.controls.hidden=false;
        const panel=panelFor(state);
        if(!panel.childNodes.length){
            const {columns,error}=state.result;
            if(error) {
                panel.textContent=error;
                if(state.result.imageError) localImageActions(state, panel);
                if(state.result.engineError) isolatedAction(state,panel);
            }
            else if(state.result.noText)panel.textContent='No readable English text found.';
            else {
                const grid=document.createElement('div');grid.setAttribute(own,'columns');
                for(const group of columns){
                    const column=document.createElement('div');column.setAttribute(own,'column');
                    if(group.heading){const title=document.createElement('strong');title.textContent=group.heading;column.append(title);}
                    for(const text of group.paragraphs){
                        const para=document.createElement('div');para.setAttribute(own,'paragraph');
                        para.textContent=text;column.append(para);
                    }
                    grid.append(column);
                }
                if(columns.some(c=>c.heading||c.paragraphs.length)){
                     panel.append(grid);
                     if(directImageDocument){
                         // Keep the pre-translation OCR text separate from the translatable panel.
                         // The bookmark script only reads it after an explicit send click.
                         const source=document.createElement('template');
                         source.setAttribute('data-tm-direct-image-ocr-source','');
                         source.content.textContent=columns.flatMap(c=>[c.heading,...c.paragraphs]).filter(Boolean).join('\n\n').slice(0,90000);
                         panel.append(source);
                         void translateDirectWithReadyModel(state,panel,grid);
                     }
                 }
                else panel.textContent='No readable English text found.';
            }
        }
        panel.hidden=!state.open;
    }

    function draw(image, width, height) {
        const [w, h] = scaledSize(width, height);
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(image, 0, 0, w, h);
        // Force a security check before returning the canvas to the OCR library.
        ctx.getImageData(0, 0, 1, 1);
        return { canvas, width: w, height: h };
    }

    // Only the explicitly requested OCR queue may call this function.
    function requestBinary(src, maxBytes, responseType, kind) {
        const url = new URL(src, location.href);
        if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error('Unsupported ' + kind + ' URL');
        return new Promise((resolve, reject) => {
            const request = GM_xmlhttpRequest({
                method: 'GET', url: url.href, anonymous: true, responseType, timeout: 30000,
                onprogress: event => {
                    if (event.loaded > maxBytes) { reject(new Error(kind + ' too large')); request.abort(); }
                },
                onload: response => {
                    const bytes = response.response?.size ?? response.response?.byteLength;
                    if (response.status < 200 || response.status >= 300 || !bytes || bytes > maxBytes)
                        reject(new Error(kind + ' HTTP ' + response.status + ' or invalid size'));
                    else resolve(response.response);
                },
                onerror: () => reject(new Error(kind + ' request failed (' + url.hostname + ')')),
                ontimeout: () => reject(new Error(kind + ' request timed out')),
                onabort: () => reject(new Error(kind + ' request cancelled'))
            });
        });
    }

    async function cachedImage(src) {
        const url = new URL(src, location.href);
        if (!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error('Unsupported image URL');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch(url.href, { mode: 'cors', credentials: 'omit', cache: 'force-cache', signal: controller.signal });
            if (!response.ok) throw new Error('Image HTTP ' + response.status);
            if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('Image too large');
            if (!response.body) throw new Error('Image response body unavailable');
            const reader = response.body.getReader();
            const chunks = [];
            let total = 0;
            try {
                while (true) {
                    const {value, done} = await reader.read();
                    if (done) break;
                    total += value.byteLength;
                    if (total > MAX_BYTES) throw new Error('Image too large');
                    chunks.push(value);
                }
            } finally { await reader.cancel().catch(() => {}); }
            return new Blob(chunks, {type: response.headers.get('content-type') || ''});
        } finally { clearTimeout(timer); }
    }

    async function drawBlob(blob) {
        const bitmap = await createImageBitmap(blob);
        try { return draw(bitmap, bitmap.width, bitmap.height); }
        finally { bitmap.close(); }
    }

    async function pixels(image, src, status = () => {}, localBlob = null, existingOnly = false) {
        if (localBlob) {
            status('image:local-file');
            if (!localBlob.size || localBlob.size > MAX_BYTES || (localBlob.type && !localBlob.type.startsWith('image/')))
                throw new Error('Invalid local image or image too large');
            return drawBlob(localBlob);
        }
        try {
            const result = draw(image, image.naturalWidth, image.naturalHeight);
            status('image:existing');
            return result;
        } catch (_) { /* A cross-origin image may display but taint the canvas. */ }
        if(existingOnly)throw new Error('Image pixels unavailable. Click the OCR button to retry.');
        status('image:browser-cache');
        try { return await drawBlob(await cachedImage(src)); }
        catch (_) { /* Browser CORS or cache miss: explicit privileged fallback. */ }
        status('image:anonymous-request');
        return drawBlob(await requestBinary(src, MAX_BYTES, 'blob', 'Image'));
    }

    function timeout(promise, ms, stage = 'OCR') {
        let timer;
        return Promise.race([promise, new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(stage + ' timed out')), ms);
        })]).finally(() => clearTimeout(timer));
    }

    const MODEL_PATH = 'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int';
    async function getWorker(status = () => {}) {
        if (worker) { status('engine:reused'); return worker; }
        removeLegacyModel();
        // The pinned @require runs in the userscript environment, not a page
        // script tag. Site script-src must not block loading the library itself.
        const engine=typeof Tesseract==='undefined'?null:Tesseract;
        if(!engine||typeof engine.createWorker!=='function')throw new Error('OCR library unavailable');
        status('engine:initializing');
        let init;
        let rejectWorker;
        const failure = new Promise((_, reject) => { rejectWorker = reject; });
        try {
            init = engine.createWorker('eng', 1, {
                workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
                corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2',
                langPath: MODEL_PATH,
                errorHandler: error => rejectWorker(new Error('OCR engine: ' + (error?.message || String(error))))
            });
            worker = await timeout(Promise.race([init, failure]), 90000, 'OCR engine initialization');
            await timeout(Promise.race([worker.setParameters({ tessedit_pageseg_mode: '11' }), failure]), 10000, 'OCR engine configuration');
            return worker;
        } catch (error) {
            if (worker) release();
            else init?.then(value => value.terminate()).catch(() => {});
            worker = null;
            throw error;
        }
    }
    // Keep an already requested worker warm while the reader is looking at
    // the current article. Never retain an idle worker in a background tab.
    function releaseIdleWorker() {
        if (pending) return;
        clearTimeout(idleTimer);
        idleTimer = null;
        release();
    }
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) releaseIdleWorker();
    });
    function release() {
        const old = worker;
        worker = null;
        if (old) Promise.resolve(old.terminate()).catch(() => {});
    }

    // This helper owns pixel readback, candidate scoring, cropping and PNG
    // encoding. It gets an ImageBitmap, no page DOM/storage, and no network.
    function recoveryWorker() {
        const program=`'use strict';
        ${regionEvidence.toString()}
        ${intersect.toString()}
        let image;
        function choose(width,height,candidates) {
            const scale=Math.min(1,260/width,360/height);
            const sw=Math.max(1,Math.round(width*scale)),sh=Math.max(1,Math.round(height*scale));
            const sample=new OffscreenCanvas(sw,sh);
            const ctx=sample.getContext('2d',{willReadFrequently:true});
            ctx.drawImage(image,0,0,sw,sh);
            const {data:rgba}=ctx.getImageData(0,0,sw,sh);
            const choices=candidates.map(b=>({b,score:regionEvidence(rgba,sw,sh,{
                x:b.x*sw/width,y:b.y*sh/height,w:b.w*sw/width,h:b.h*sh/height
            })})).filter(c=>c.score>0).sort((a,b)=>{
                const rank=c=>c.score*(c.b.w===width?1.22:1);
                return rank(b)-rank(a);
            });
            const selected=[];
            const rect=r=>({x:r.x,right:r.x+r.w,y:r.y,bottom:r.y+r.h});
            for(const {b} of choices){
                if(selected.some(r=>intersect(rect(r),rect(b))>=.55*Math.min(b.w*b.h,r.w*r.h)))continue;
                selected.push(b);
                if(selected.length===2)break;
            }
            return selected;
        }
        self.onmessage=async({data:{id,bitmap,candidates,tile}})=>{
            try{
                if(bitmap){
                    image=bitmap;
                    self.postMessage({id,value:choose(bitmap.width,bitmap.height,candidates)});
                    return;
                }
                const b=tile;
                const cap=Math.min(1.25,1400/b.w,1150/b.h,Math.sqrt(1000000/(b.w*b.h)));
                const width=Math.max(1,Math.round(b.w*cap)),height=Math.max(1,Math.round(b.h*cap));
                const canvas=new OffscreenCanvas(width,height);
                canvas.getContext('2d',{alpha:false}).drawImage(image,b.x,b.y,b.w,b.h,0,0,width,height);
                const blob=await canvas.convertToBlob({type:'image/png'});
                self.postMessage({id,value:{blob,width,height}});
            }catch(error){self.postMessage({id,error:String(error?.message||error)});}
        };`;
        const url=URL.createObjectURL(new Blob([program],{type:'text/javascript'}));
        let helper;
        try{helper=new Worker(url);}finally{URL.revokeObjectURL(url);}
        let id=0,pending=null;
        helper.onmessage=({data})=>{
            if(pending?.id!==data.id)return;
            const task=pending;pending=null;
            if(data.error)task.reject(Error(data.error));else task.resolve(data.value);
        };
        helper.onerror=event=>{
            const task=pending;pending=null;
            task?.reject(Error(event.message||'OCR recovery worker unavailable'));
        };
        function call(payload,transfer=[]){
            return new Promise((resolve,reject)=>{
                pending={id:++id,resolve,reject};
                helper.postMessage({id,...payload},transfer);
            });
        }
        return {call,close:()=>{helper.terminate();pending=null;}};
    }

    // No main-thread crop/readback fallback when OffscreenCanvas or worker
    // creation is blocked. The primary recognition remains fully usable.
    async function recoverText(engine,canvas,width,height,data,stillCurrent,status) {
        if(typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function'||typeof Worker!=='function')return data;
        const base=ocrWords(data);
        if((!base.length&&hasRecognizedText(data))||!stillCurrent())return data;
        const candidates=recoveryCandidates(base.filter(w=>!Number.isFinite(w.confidence)||w.confidence>=40),width,height);
        if(!candidates.length)return data;
        let merged=base,helper,bitmap,done=false;
        try{
            helper=recoveryWorker();
            const making=createImageBitmap(canvas).then(value=>{
                if(done)value.close();
                return value;
            });
            bitmap=await timeout(making,2000,'OCR recovery snapshot');
            if(!stillCurrent())return data;
            const selected=await timeout(helper.call({bitmap,candidates},[bitmap]),1800,'OCR region selection');
            bitmap=null;
            const deadline=performance.now()+8500;
            for(const b of selected){
                if(!stillCurrent())break;
                const time=deadline-performance.now();
                if(time<700)break;
                const tile=await timeout(helper.call({tile:b}),Math.min(time,2000),'OCR region preparation');
                if(!stillCurrent())break;
                status('recognition:checking missed lines');
                try{
                    const {data:regional}=await timeout(engine.recognize(tile.blob,{}, {text:true,blocks:true}),
                        Math.min(Math.max(1,deadline-performance.now()),5500),'OCR region recovery');
                    if(!stillCurrent())break;
                    merged=combineRecoveredWords(merged,regional,b,tile.width,tile.height);
                }catch(_){
                    // A timed-out optional call may still occupy this worker.
                    // Keep the baseline result and recreate the worker later.
                    release();
                    break;
                }
            }
        }catch(_){ /* Optional recovery, including restrictive page policies. */ }
        finally{
            done=true;
            bitmap?.close();
            helper?.close();
        }
        if(merged.length<=base.length)return data;
        return {...data,positionedWords:merged,text:merged.map(w=>w.text).join(' '),
            confidence:Math.max(Number(data.confidence)||0,40)};
    }

    function enqueue(state, localBlob = null) {
        if (state.busy) return state.job;
        const src = state.src;
        state.busy = true;
        label(state, '…');
        pending++;
        clearTimeout(idleTimer);
        state.job = queue = queue.then(async () => {
            if (!state.open || !state.image.isConnected || sourceOf(state.image) !== src) return;
            let imageError = true;
            try {
                const status = value => {
                    // Text/title survive the diagnostic HTML snapshot; no image bytes.
                    if (state.button) state.button.title = 'OCR: ' + value;
                };
                const { canvas, width, height } = await pixels(state.image, src, status, localBlob, state.directAuto === true);
                imageError = false;
                if (!state.open || !state.image.isConnected || sourceOf(state.image) !== src) return;
                const engine = await getWorker(status);
                status('recognition');
                const { data:primary } = await timeout(engine.recognize(canvas, {}, { text: true, blocks: true }), 90000, 'OCR recognition');
                const stillCurrent=()=>state.open&&state.image.isConnected&&sourceOf(state.image)===src;
                const data=state.automatic?primary:await recoverText(engine,canvas,width,height,primary,stillCurrent,status);
                if(!stillCurrent())return;
                status('complete');
                if (sourceOf(state.image) === src) state.result = hasRecognizedText(data) ? { columns: readingColumns(data, width) } : { noText:true, columns:[] };
            } catch (error) {
                release();
                if (sourceOf(state.image) === src) state.result = { imageError, engineError: !imageError, error: 'OCR failed [' + (state.button?.title || 'OCR') + ']: ' + (error?.message || String(error)) };
            }
            if (sourceOf(state.image) === src) render(state);
        }).catch(console.warn).finally(() => {
            state.busy = false;
            pending--;
            label(state, '譯');
            if(state.src!==src&&state.open&&state.image.isConnected)void enqueue(state);
            if (!pending) {
                if (document.hidden) releaseIdleWorker();
                else idleTimer = setTimeout(releaseIdleWorker, IDLE_MS);
            }
            refreshMenu();
        });
        return state.job;
    }

    function setOpen(state, open, automatic=false) {
        stateFor(state.image);
        state.open = open;
        if(open)state.automatic=automatic;
        state.button?.setAttribute('aria-expanded',String(open));
        refreshMenu();
        if (!open) {
            if (state.panel) state.panel.hidden = true;
            refreshMenu();
            return Promise.resolve();
        }
        if (state.result?.error) {
            state.result = null;
            state.panel?.remove();
            state.panel = null;
        }
        if (state.result) { render(state); return Promise.resolve(); }
        if(!automatic||state.screened!==true)state.controls.hidden=false;
        return enqueue(state);
    }
    function toggle(state) {
        state.directAuto=false;
        return setOpen(state, !state.open || (directImageDocument && !!state.result?.error));
    }
    function toggleAll(){
        allOpen=!allOpen;
        if(!allOpen){
            stopScan();
            for(const state of states.values()){
                state.handled=false;
                if(state.open)void setOpen(state,false);
            }
            if(selectionOpen)scanOnRequest();
        }else{
            for(const state of states.values())state.handled=false;
            scanOnRequest();
        }
        refreshMenu();
    }
    function toggleSelection(){
        selectionOpen=!selectionOpen;
        if(selectionOpen)scanOnRequest();
        else if(!allOpen){
            stopScan();
            for(const state of states.values())if(!state.open&&state.controls)state.controls.hidden=state.screened===true;
        }
        refreshMenu();
    }

    refreshMenu();
    activate();
    if(directImageDocument){
        // Direct navigation to a standalone image is the explicit recognition
        // request. Never do this for images embedded in ordinary pages.
        const image=document.querySelector('body > img');
        const startDirect=()=>{
            prepare(image);
            const state=states.get(image);
            if(state?.button&&!state.busy&&!state.result){
                state.directAuto=true;
                void setOpen(state,true);
            }
        };
        if(image?.complete)startDirect();
        else image?.addEventListener('load',startDirect,{once:true});
    }else{
        startPassive();
    }
    }
    // Wait until the parser has finished before adding OCR controls.
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
    else if(document.body)init();
})();

})();
// END TM SCRIPT EXECUTION GATE
