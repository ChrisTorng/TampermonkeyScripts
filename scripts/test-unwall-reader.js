'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

// Set UNWALL_CHROME to a local Chromium executable with Python Playwright installed.
test('Unwall dynamically written frame, in-place translation, safety and manual report', {
    skip: !process.env.UNWALL_CHROME
}, () => {
    const result = spawnSync(process.env.PYTHON || 'python', ['-c', String.raw`
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
url = 'https://unwall.app/www.economist.com/interactive/1843/2026/09/18/cocaine-trafficking-sierra-leone'
diag = Path('src/WebDiagnostics.user.js').read_text(encoding='utf8')
diag = diag.replace('    function collectFrameReports(', '    window.collectTest = collectFrameReports; function collectFrameReports(')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ['UNWALL_CHROME'])
    for mode in ['baseline','reader','bundle','password','translated','other']:
        t = browser.new_page(viewport={'width':288,'height':432},is_mobile=True)
        t.on('pageerror',lambda e: print('page error:',str(e)[:100]))
        t.add_init_script('window.GM_getValue=(k,v)=>v;window.GM_setValue=window.GM_deleteValue=window.GM_registerMenuCommand=()=>{}')
        t.add_init_script(script=diag)
        if mode != 'baseline':
            t.add_init_script(path='src/SharedMenuAllInOne.user.js' if mode=='bundle' else 'src/TranslatePreformattedText.user.js')
        shell = '<html lang="zh-TW"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><iframe style="width:100vw;height:100vh;border:none" title="Article content" sandbox="allow-same-origin allow-scripts allow-forms"></iframe></body></html>'
        if mode == 'other': shell=shell.replace('Article content','Other')
        t.route('**/*',lambda r:r.fulfill(body=shell,content_type='text/html'))
        t.goto(url)
        t.wait_for_timeout(360)
        t.evaluate("""mode=>{
            const doc=document.querySelector('iframe').contentDocument;
            doc.open();
            doc.write('<html lang="en"><main><h1 style="font:900 42px Georgia">Example headline</h1><img width=80 height=40 src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">'+
                (mode==='password'?'<input type=password>':'')+
                '<p>Example <a href="#target">inline</a> text</p><button>Do not copy</button>'+
                ('<p>'+(mode==='translated'?'已經完成翻譯':'A sample paragraph with several English words. ').repeat(8)+'</p>').repeat(20)+'</main></html>');
            doc.close();
        }""",mode)
        t.wait_for_timeout(700)
        t.set_default_timeout(2500)
        reader=t.locator('#tm-unwall-reader')
        print(mode,reader.count())
        if mode not in ('reader','bundle'):
            assert reader.count()==0
            if mode=='password':
                assert t.evaluate('collectTest(false)').get('frames')[0]['status']=='password-form-excluded'
            t.close()
            continue
        assert reader.is_visible() and reader.locator('p').count()==22
        assert reader.locator('p').nth(1).inner_text()=='Example inline text'
        assert 'Do not copy' not in reader.inner_text()
        assert t.evaluate('document.body.innerText.includes("Example headline")')
        before=t.evaluate('collectTest(false)')['frames'][0]
        assert before['readerMode']=='mirror' and before['readerLatin']>5000
        assert before['translation']['segments'][-1]['latin']>0 and 'dom' not in before
        assert t.locator('#tm-unwall-toggle').count()==0
        frame=t.frames[1]
        assert frame.evaluate('document.images[0].naturalWidth')==1
        initial=frame.locator('h1').evaluate('e=>getComputedStyle(e).font')
        assert 'Georgia' in initial and '42px' in initial
        assert t.evaluate('document.elementFromPoint(110,160).tagName')=='IFRAME'
        # Simulate DOM edits only. This does not invoke a native browser translator.
        reader.evaluate("""e=>{
            e.firstChild.textContent='文章標題';
            e.children[1].children[1].firstChild.data='連結';
            e.lastChild.innerHTML='<font>內文最後一段</font>';
        }""")
        assert frame.locator('h1').inner_text()=='文章標題'
        assert frame.locator('h1').evaluate('e=>getComputedStyle(e).font')==initial
        assert frame.locator('a').inner_text()=='連結'
        assert frame.locator('a').get_attribute('href')=='#target'
        assert frame.locator('p').last.inner_text()=='內文最後一段'
        assert frame.locator('img').is_visible()
        assert frame.locator('font').count()==0
        reader.evaluate("e=>e.firstChild.textContent='Example headline'")
        assert frame.locator('h1').inner_text()=='Example headline'
        assert t.evaluate("collectTest(false)")['frames'][0]['readerHan']>0
        # A large figure before the text breaks percentage-based scroll sync.
        frame.evaluate("document.querySelector('img').height=12000")
        for i in [5,15,7]:
            frame.evaluate("i=>document.querySelectorAll('p')[i].scrollIntoView()",i)
            t.wait_for_timeout(180)
            assert reader.evaluate("""(v,i)=>{
                const rect=v.children[i+1].getBoundingClientRect();
                const height=v.dataset.unwallLayout==='compact' ? window.innerHeight : v.clientHeight;
                return rect.top < height && rect.bottom > 0;
            }""",i), i
        t.evaluate('document.querySelector("iframe").remove()')
        assert reader.count()==0
        t.close()
`], { encoding:'utf8',timeout:60000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /page error:/);
});
