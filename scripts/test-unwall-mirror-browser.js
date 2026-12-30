'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

test('Unwall text mirror fits a short mobile article and retains cloned translation slots', {
    skip: !process.env.CONTROL_BROWSER_BIN && 'Set CONTROL_BROWSER_BIN to Chromium',
}, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tm-unwall-mirror-'));
    try {
        const source = fs.readFileSync(path.join(__dirname, '../src/TranslatePreformattedText.user.js'), 'utf8');
        const start = source.indexOf('    function startUnwallTranslation()');
        const end = source.indexOf('    startUnwallTranslation();', start);
        assert.ok(start >= 0 && end > start);
        const mirror = source.slice(start, end).replace(
            "if (location.hostname !== 'unwall.app' || window !== window.top) return;",
            'if (window !== window.top) return;');
        // The length distribution is from the reported 36-paragraph article;
        // all fixture text is neutral, and no content or network asset is copied.
        const lengths = [29,33,95,7,96,139,103,32,113,138,82,77,58,160,159,197,105,36,
            83,141,129,161,49,235,179,65,79,61,128,123,87,98,197,0,242,181];
        const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style>
<iframe title="Article content"></iframe><output id="result" data-status="pending"></output>
<script>${mirror.replace(/<\/script/gi, '<\\/script')}</script>
<script>
const delay = () => new Promise(resolve => setTimeout(resolve, 100));
const check = (v, message) => { if (!v) throw Error(message); };
const fill = (n) => ('Neutral sample words describe a fictional example. ').repeat(Math.ceil(n/47)).slice(0,n);
const frame = document.querySelector('iframe');
const doc = frame.contentDocument;
doc.open();
doc.write('<html lang="en"><article>' + ${JSON.stringify(lengths)}.map((n,i) =>
 i===2 ? '<p>Intro <a href="#target">example link</a> is preserved.</p>' : '<p>'+fill(n)+'</p>').join('') + '</article></html>');
doc.close();
startUnwallTranslation();
(async () => {
 try {
  await delay();
  const view = document.querySelector('#tm-unwall-reader');
  check(view && view.children.length >= 34, 'mirror missing or incomplete');
  // Reproduce the formerly clipped geometry on the same content.
  const style = view.style.cssText, margins = [...view.children].map(p=>p.style.margin);
  view.style.cssText='position:fixed;inset:0;z-index:-1;overflow:hidden;font:18px/1.6 system-ui';
  [...view.children].forEach(p=>p.style.removeProperty('margin'));
  check(view.scrollHeight > view.clientHeight * 2, 'baseline must reproduce a tall clipped mirror');
  view.style.cssText=style;
  [...view.children].forEach((p,i)=>p.style.margin=margins[i]);
  check(view.dataset.unwallLayout==='compact', 'reported-size article should use compact layout');
  const rects = [...view.children].map(p=>p.getBoundingClientRect());
  check(rects.every(r=>r.top>=0 && r.bottom<=innerHeight+1 && r.right<=innerWidth+1), 'all paragraphs must fit in viewport');
  const a = doc.querySelector('a');
  const slot = view.children[2].querySelectorAll('[data-unwall-slot]')[1];
  check(slot && slot.textContent==='example link', 'inline link slot missing');
  const clone = slot.cloneNode(true);
  clone.textContent='連結譯文';
  const wrap = document.createElement('font'); wrap.append(clone); slot.replaceWith(wrap);
  await delay();
  check(a.textContent==='連結譯文' && a.getAttribute('href')==='#target', 'cloned translation slot did not map to original link');
  clone.textContent='example link';
  await delay();
  check(a.textContent==='example link', 'restoring source text failed');
  const last = view.lastElementChild;
  last.textContent='最後一段的譯文';
  await delay();
  check(doc.querySelector('p:last-child').textContent==='最後一段的譯文', 'last paragraph did not receive translation');
  // Very long documents must keep the scroll-aligned mirror, not be shrunk indefinitely.
  const next = document.createElement('iframe'); next.title='Article content'; frame.replaceWith(next);
  next.contentDocument.open();
  next.contentDocument.write('<html lang="en"><article>'+Array.from({length:36},()=>'<p>'+fill(3500)+'</p>').join('')+'</article></html>');
  next.contentDocument.close();
  await delay(); await delay();
  check(document.querySelector('#tm-unwall-reader')?.dataset.unwallLayout==='scroll','long content must keep scroll mode');
  next.remove(); await delay();
  check(!document.querySelector('#tm-unwall-reader'), 'mirror was not retired');
  document.querySelector('#result').dataset.status='passed';
 } catch(error) { const out=document.querySelector('#result'); out.dataset.status='failed'; out.textContent=String(error.stack||error); }
})();
</script>`;
        const file = path.join(dir, 'fixture.html');
        fs.writeFileSync(file, html);
        const result = spawnSync(process.env.CONTROL_BROWSER_BIN, [
            '--headless=new', '--disable-gpu', '--no-first-run', '--no-sandbox', '--disable-dev-shm-usage',
            '--user-data-dir=' + path.join(dir, 'profile'), '--window-size=288,432',
            '--virtual-time-budget=5000', '--dump-dom', pathToFileURL(file).href,
        ], { encoding:'utf8', timeout:30000, maxBuffer:5*1024*1024 });
        assert.ifError(result.error);
        assert.equal(result.status, 0, result.stderr);
        const report = result.stdout.match(/<output id="result"[^>]*>[\s\S]*?<\/output>/)?.[0];
        assert.match(report || 'Missing browser report', /data-status="passed"/, report);
    } finally { fs.rmSync(dir, {recursive:true, force:true}); }
});
