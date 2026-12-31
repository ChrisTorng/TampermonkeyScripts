'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

// Replay the reported browser state (not proprietary article content). The
// actual native translation service is not invoked; DOM edits stand in for it.
// Run with UNWALL_CHROME=google-chrome and Python Playwright installed.
test('Playwright: reported Unwall reversion and publisher navigation, baseline versus fix', {
    skip: !process.env.UNWALL_CHROME && 'Set UNWALL_CHROME to Chromium',
}, () => {
    const result = spawnSync(process.env.PYTHON || 'python', ['-c', String.raw`
import os, subprocess, shutil, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE = '5aa0e120906c20a1124e152448bc44e61910bc9c'
original = 'https://www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html'
unwall = 'https://unwall.app/' + original.removeprefix('https://')
def old(name):
    return subprocess.check_output(['git','show',BASE+':src/'+name+'.user.js'],text=True)
def current(name):
    return Path('src/'+name+'.user.js').read_text(encoding='utf8')
lengths = [29,33,95,7,96,139,103,32,113,138,82,77,58,160,159,197,105,36,
           83,141,129,161,49,235,179,65,79,61,128,123,87,98,197,0,242,181]
gm = 'window.GM_getValue=(k,v)=>v;window.GM_setValue=window.GM_deleteValue=window.GM_registerMenuCommand=()=>{};window.GM_listValues=()=>[];'
shell = '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><div translate="no"><span>Protected inline text</span></div><iframe style="position:fixed;inset:0;width:100%;height:100%;border:0" title="Article content" sandbox="allow-same-origin allow-scripts"></iframe></body></html>'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which(os.environ["UNWALL_CHROME"]),args=['--no-sandbox'])
    for mode in ('baseline','fixed','bundle'):
        page = browser.new_page(viewport={'width':288,'height':432},is_mobile=True,has_touch=True)
        errors = []
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.add_init_script(gm)
        source = old('TranslatePreformattedText') if mode=='baseline' else current('SharedMenuAllInOne' if mode=='bundle' else 'TranslatePreformattedText')
        page.add_init_script(source)
        page.route('**/*',lambda route: route.fulfill(body=shell,content_type='text/html'))
        page.goto(unwall)
        page.evaluate("""lengths=>{
          const fill=(n,i)=>('Neutral sample words describe fictional example '+i+'. ').repeat(Math.ceil(n/40)).slice(0,n);
          const doc=document.querySelector('iframe').contentDocument;
          doc.open();
          doc.write('<html lang="en"><main><article>'+lengths.map((n,i)=>
            i===2 ? '<p>Intro <a href="#target">example link</a> is preserved.</p>' : '<p>'+fill(n,i)+'</p>').join('')+'</article></main></html>');
          doc.close();
        }""",lengths)
        mirror=page.locator('#tm-unwall-reader')
        expect(mirror).to_have_count(1,timeout=4000)
        frame=page.frames[1]
        link=frame.locator('a')
        last=frame.locator('p').last
        english=last.inner_text()
        # Model the native browser translator's DOM mutations, then the reported
        # English frame reset while the top-level mirror remains Chinese.
        mirror.evaluate("""v=>{
          v.children[2].querySelectorAll('[data-unwall-slot]')[1].textContent='連結譯文';
          v.lastElementChild.textContent='最後一段譯文';
        }""")
        expect(link).to_have_text('連結譯文')
        expect(last).to_have_text('最後一段譯文')
        frame.evaluate("""english=>{
          document.querySelector('p:last-child').firstChild.data=english;
          document.querySelector('a').replaceChildren(document.createTextNode('example link'));
        }""",english)
        page.wait_for_timeout(650)
        assert mirror.locator('p').last.inner_text()=='最後一段譯文'
        if mode=='baseline':
            assert last.inner_text()==english and link.inner_text()=='example link', 'baseline must reproduce the reported split state'
            assert any('inlineTags is not defined' in err for err in errors), errors
            print('BASELINE: Chinese mirror + English frame; inlineTags exception',flush=True)
        else:
            expect(last).to_have_text('最後一段譯文')
            expect(link).to_have_text('連結譯文')
            assert link.get_attribute('href')=='#target'
            # Repeated publisher resets must yield to the browser event loop.
            frame.evaluate("""english=>{
                const text=document.querySelector('p:last-child').firstChild;
                window.resetCount=0;
                window.resetObserver=new MutationObserver(()=>{
                    if(text.data!==english){window.resetCount++;text.data=english;}
                });
                window.resetObserver.observe(text,{characterData:true});
                text.data=english;
            }""",english)
            page.wait_for_timeout(700)
            assert 1 <= frame.evaluate('resetCount') <= 8
            frame.evaluate('resetObserver.disconnect()')
            expect(last).to_have_text('最後一段譯文')
            # Independent translation and new publisher text are not overwritten.
            frame.evaluate("document.querySelector('a').firstChild.data='獨立更新'")
            page.wait_for_timeout(300)
            expect(link).to_have_text('獨立更新')
            # The browser's Show original operation restores the original text.
            mirror.evaluate('(v,english)=>v.lastElementChild.textContent=english',english)
            expect(last).to_have_text(english)
            # An unrelated replacement must not receive stale text.
            frame.evaluate("document.querySelector('p:last-child').replaceChildren('A different passage')")
            page.wait_for_timeout(300)
            expect(last).to_have_text('A different passage')
            assert not any('inlineTags is not defined' in err for err in errors), errors
            print(mode+': reset repaired; link, independent changes and Show original preserved',flush=True)
        page.close()

    # Replay the reported Economist shape: an initial reader with headings,
    # captions and related links, followed by 14 long article paragraphs.
    # Use only observed lengths, not article content or external requests.
    economist='https://unwall.app/www.economist.com/business/2026/12/29/surging-electricity-investment-is-transforming-life-in-the-global-south'
    reported_base='f43dd6723236b2b4ef1251d06da113e3de7acc95'
    for mode in ('baseline','fixed','bundle'):
        page=browser.new_page(viewport={'width':288,'height':432},is_mobile=True,has_touch=True)
        page.add_init_script(gm)
        source=subprocess.check_output(['git','show',reported_base+':src/TranslatePreformattedText.user.js'],text=True) if mode=='baseline' else current('SharedMenuAllInOne' if mode=='bundle' else 'TranslatePreformattedText')
        page.add_init_script(source)
        page.route('**/*',lambda route:route.fulfill(body=shell,content_type='text/html'))
        page.goto(economist)
        page.evaluate("""()=>{
            const doc=document.querySelector('iframe').contentDocument;
            doc.open();
            doc.write('<html lang="en"><main><h1>Early fictional headline</h1><p>'+('Early reader caption sample. '.repeat(12))+'</p><div id="article"></div><p>'+('Related article sample words. '.repeat(24))+'</p></main></html>');
            doc.close();
        }""")
        mirror=page.locator('#tm-unwall-reader')
        expect(mirror).to_have_count(1,timeout=5000)
        frame=page.frames[1]
        mirror.evaluate("v=>v.children[0].textContent='已翻譯標題'")
        expect(frame.locator('h1')).to_have_text('已翻譯標題')
        frame.evaluate("""lengths=>{
            const host=document.querySelector('#article');
            for (const [i,n] of lengths.entries()) {
                const p=document.createElement('p');
                p.textContent=('Neutral late article paragraph '+i+'. ').repeat(Math.ceil(n/30)).slice(0,n);
                host.append(p);
            }
        }""",[462,707,462,458,239,403,516,468,369,423,479,632,314,312])
        page.wait_for_timeout(900)
        if mode=='baseline':
            assert mirror.locator('p').count()==3, 'baseline must retain stale early mirror'
            assert 'Neutral late article paragraph' in frame.locator('#article p').first.inner_text()
            print('BASELINE Economist: 14 live paragraphs missing from translated mirror',flush=True)
        else:
            expect(mirror.locator('p')).to_have_count(17)
            expect(frame.locator('h1')).to_have_text('已翻譯標題')
            # Emulate browser translation of newly inserted slots; preserve old
            # translated text and all original nodes rather than rewriting HTML.
            mirror.evaluate("""v=>{for(let i=2;i<16;i++)v.children[i].textContent='後載文章的譯文'+i}""")
            expect(frame.locator('#article p').first).to_have_text('後載文章的譯文2')
            expect(frame.locator('#article p').last).to_have_text('後載文章的譯文15')
            expect(frame.locator('h1')).to_have_text('已翻譯標題')
            print(mode+': late paragraphs enter existing mirror, old translations survive',flush=True)
        page.close()

    for mode in ('baseline','fixed'):
        for scenario in ('normal','canonical','slow','late-canonical'):
            page = browser.new_page()
            source = old('ArchiveToday') if mode=='baseline' else current('ArchiveToday')
            page.add_init_script("if (location.hostname==='www.nytimes.com') {\n"+source+"\n}")
            def mock(route):
                url=route.request.url
                if url.endswith('/slow.png'):
                    # Keep the resource pending; no external page or asset is fetched.
                    return
                if url.startswith('https://www.nytimes.com/'):
                    body='<html><body>Neutral article fixture'
                    if scenario=='canonical':
                        body+="<script>history.replaceState({},'',location.pathname+'?canonical=1')</script>"
                    if scenario=='late-canonical':
                        body+="<script>document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>history.replaceState({},'',location.pathname+'?canonical=1'),50))</script>"
                    if scenario in ('slow','late-canonical'):
                        body+='<img src="/slow.png">'
                    route.fulfill(body=body+'</body></html>',content_type='text/html')
                else:
                    route.fulfill(body='<html><body>Neutral reader fixture</body></html>',content_type='text/html')
            page.route('**/*',mock)
            page.goto(original,wait_until='domcontentloaded')
            ready_at=time.monotonic()
            target=unwall+('?canonical=1' if scenario in ('canonical','late-canonical') else '')
            if mode=='baseline' and scenario!='normal':
                page.wait_for_timeout(2600)
                assert page.url.startswith(original), (scenario,page.url)
                print('BASELINE: '+scenario+' prevented automatic navigation',flush=True)
            else:
                page.wait_for_url(target,timeout=5000)
                elapsed=time.monotonic()-ready_at
                if scenario in ('slow','late-canonical'): assert elapsed < 1.8, ('slow redirect',elapsed)
                print('DOM-ready to target: %.0f ms' % (1000*elapsed),flush=True)
                page.go_back(wait_until='domcontentloaded',timeout=5000)
                page.wait_for_timeout(1000)
                expected=original+('?canonical=1' if scenario in ('canonical','late-canonical') else '')
                assert page.url==expected, (mode,scenario,'back',page.url)
                page.go_forward(wait_until='domcontentloaded',timeout=5000)
                assert page.url==target, (mode,scenario,'forward',page.url)
                if mode=='fixed' and scenario=='normal':
                    page.goto(original,wait_until='domcontentloaded')
                    page.wait_for_url(target,timeout=5000)
                print(mode+': '+scenario+' navigation / Back / Forward passed',flush=True)
            page.close()
    original='https://www.washingtonpost.com/nation/2026/12/30/california-is-giving-customers-right-speak-human/'
    unwall='https://unwall.app/'+original.removeprefix('https://')
    for mode in ('baseline','fixed','bundle'):
        for scenario in ('canonical','slow','late-canonical'):
            page=browser.new_page()
            page.add_init_script(gm)
            source=subprocess.check_output(['git','show',reported_base+':src/InternetArchive.user.js'],text=True) if mode=='baseline' else current('SharedMenuAllInOne' if mode=='bundle' else 'InternetArchive')
            # Bundle may run its reader logic on the synthetic destination, so
            # inject only on the publisher URL.
            page.add_init_script("if(location.hostname==='www.washingtonpost.com'){\n"+source+"\n}")
            def mock_wp(route):
                url=route.request.url
                if url.endswith('/slow.png'): return
                if url.startswith(original):
                    body='<html><title>Neutral publisher fixture</title><body>Neutral article'
                    if scenario=='canonical': body+="<script>history.replaceState({},'',location.pathname+'?canonical=1')</script>"
                    if scenario=='late-canonical':
                        body+="<script>document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>history.replaceState({},'',location.pathname+'?canonical=1'),50))</script>"
                    if scenario in ('slow','late-canonical'): body+='<img src="/slow.png">'
                    route.fulfill(body=body+'</body></html>',content_type='text/html')
                else: route.fulfill(body='<html><body>Neutral reader fixture</body></html>',content_type='text/html')
            page.route('**/*',mock_wp)
            page.goto(original,wait_until='domcontentloaded')
            ready_at=time.monotonic()
            target=unwall+('?canonical=1' if scenario in ('canonical','late-canonical') else '')
            if mode=='baseline':
                page.wait_for_timeout(2600)
                assert page.url.startswith(original),(mode,scenario,page.url)
                print('BASELINE Washington Post: '+scenario+' blocks navigation',flush=True)
            else:
                page.wait_for_url(target,timeout=6000)
                elapsed=time.monotonic()-ready_at
                if scenario in ('slow','late-canonical'): assert elapsed < 1.8, ('slow redirect',elapsed)
                print('DOM-ready to target: %.0f ms' % (1000*elapsed),flush=True)
                page.go_back(wait_until='domcontentloaded',timeout=6000)
                page.wait_for_timeout(1000)
                assert page.url==original+('?canonical=1' if scenario in ('canonical','late-canonical') else ''),(mode,scenario,page.url)
                page.go_forward(wait_until='domcontentloaded',timeout=6000)
                assert page.url==target,(mode,scenario,'forward',page.url)
                print(mode+' Washington Post: '+scenario+' redirects and Back/Forward work',flush=True)
            page.close()
    browser.close()
`], {encoding:'utf8',timeout:160000});
    process.stdout.write(result.stdout || '');
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stdout+result.stderr);
});
