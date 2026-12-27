'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

// Set UNWALL_CHROME to a local Chromium executable with Python Playwright installed.
test('Unwall dynamically written frame, toggle, safety and manual report', {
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
    for mode in ['baseline','reader','password','translated','other']:
        t = browser.new_page(viewport={'width':288,'height':432},is_mobile=True)
        t.on('pageerror',lambda e: print('page error:',str(e)[:100]))
        t.add_init_script('window.GM_getValue=(k,v)=>v;window.GM_setValue=window.GM_deleteValue=window.GM_registerMenuCommand=()=>{}')
        t.add_init_script(script=diag)
        if mode != 'baseline':
            t.add_init_script(path='src/UnwallTranslation.user.js')
        shell = '<html lang="zh-TW"><body><iframe title="Article content" sandbox="allow-same-origin allow-scripts allow-forms"></iframe></body></html>'
        if mode == 'other': shell=shell.replace('Article content','Other')
        t.route('**/*',lambda r:r.fulfill(body=shell,content_type='text/html'))
        t.goto(url)
        t.wait_for_timeout(360)
        t.evaluate("""mode=>{
            const doc=document.querySelector('iframe').contentDocument;
            doc.open();
            doc.write('<html lang="en"><main><h1>Example headline</h1>'+
                (mode==='password'?'<input type=password>':'')+
                '<p>Example <em>inline</em> text</p><button>Do not copy</button>'+
                ('<p>'+(mode==='translated'?'已經完成翻譯':'A sample paragraph with several English words. ').repeat(8)+'</p>').repeat(20)+'</main></html>');
            doc.close();
        }""",mode)
        t.wait_for_timeout(700)
        reader=t.locator('#tm-unwall-reader')
        print(mode,reader.count())
        if mode != 'reader':
            assert reader.count()==0
            if mode=='password':
                assert t.evaluate('collectTest(false)').get('frames')[0]['status']=='password-form-excluded'
            t.close()
            continue
        assert reader.is_visible() and reader.locator('p').count()==21
        assert reader.locator('p').first.inner_text()=='Example inline text'
        assert 'Do not copy' not in reader.inner_text()
        assert t.evaluate('document.body.innerText.includes("Example headline")')
        before=t.evaluate('collectTest(false)')['frames'][0]
        assert before['readerMode']=='reader' and before['readerLatin']>5000
        assert before['translation']['segments'][-1]['latin']>0 and 'dom' not in before
        t.locator('#tm-unwall-toggle').click(timeout=2000)
        assert not reader.is_visible()
        assert t.evaluate('collectTest(false)')['frames'][0]['readerMode']=='original'
        t.locator('#tm-unwall-toggle').click(timeout=2000)
        assert reader.is_visible()
        t.evaluate('document.querySelector("iframe").remove()')
        assert reader.count()==0
        t.close()
`], { encoding:'utf8',timeout:30000 });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout, /page error:/);
});
