"""Real Tampermonkey extension startup test. No direct userscript injection.

Run in an isolated Chromium profile, with a genuine unpacked Tampermonkey
release. A missing registry response is a failure, not a fast page pass.
"""
import argparse
import asyncio
import hashlib
import fnmatch
import http.server
import io
import json
import pathlib
import re
import subprocess
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import zipfile

from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeout

STORE_ID = "dhdgffkkebhmkfjojejmpbldmpobfkfo"
REGISTRY_REQUEST = "tm-webdiag:versions:request:v1"
REGISTRY_RESPONSE = "tm-webdiag:versions:response:v1"
NAME = "Shared Floating Menu — All in One"

HEARTBEAT = """<script>
window.tmTest = {beats: 0, maxGap: 0, previous: performance.now()};
setInterval(() => {
  const t = performance.now();
  tmTest.maxGap = Math.max(tmTest.maxGap, t - tmTest.previous);
  tmTest.previous = t; tmTest.beats++;
}, 100);
</script>"""
SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="white"/><text x="20" y="70" font-size="30">OCR REGRESSION TEST</text></svg>'
IMAGE = "data:image/svg+xml," + urllib.parse.quote(SVG)

def fixture(kind):
    body = "<main><h1>Native userscript startup</h1><p>English article content.</p><pre>Example formatted English content.\nSecond line.</pre></main>"
    if kind in ("ocr","ocr-csp"):
        body += '<figure><img id="ocr-fixture" width="600" height="300" src="' + IMAGE + '"><figcaption>OCR screenshot</figcaption></figure>'
    elif kind == "images":
        body += "".join(f'<figure><img width="300" height="150" src="{IMAGE}"><figcaption>Slide {i}</figcaption></figure>' for i in range(30))
    elif kind == "github":
        body += '<article class="markdown-body"><h2>Spatial upsamplers</h2>'
        body += '<pre><code>python run.py --upscale 2</code></pre>'
        body += "".join(f'<section><h3>Example {i}</h3><p>English documentation for a generated result.</p><figure><img width="300" height="150" src="{IMAGE}"></figure><pre><code>config = {i}</code></pre></section>' for i in range(32))
        body += '</article><iframe src="about:blank"></iframe>'
    elif kind == "dynamic":
        body += '<main id="feed"></main><iframe src="/fixture/plain"></iframe>'
        body += """<script>
let n=0;
const t=setInterval(()=>{const feed=document.getElementById('feed');
const p=document.createElement('p');p.textContent='Dynamic item '+n;
feed.append(p);if(feed.children.length>20)feed.firstElementChild.remove();
if(++n>=100)clearInterval(t);},40);
</script>"""
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Startup fixture</title>'
            + HEARTBEAT + '</head><body>' + body + '</body></html>').encode()

def download_extension(directory, browser_version, edge=False):
    # Official Chrome Web Store update service, never a third-party CRX mirror.
    store_id="iikmkjmpaadaobahmlepeloendndfphd" if edge else STORE_ID
    endpoint="https://edge.microsoft.com/extensionwebstorebase/v1/crx" if edge else "https://clients2.google.com/service/update2/crx"
    query = urllib.parse.urlencode({"response":"redirect","prodversion":browser_version,
        "acceptformat":"crx3","x":"id="+store_id+"&uc"})
    req = urllib.request.Request(endpoint+"?"+query,
        headers={"User-Agent":"Mozilla/5.0 Chrome/"+browser_version+" Safari/537.36"})
    try:
        with urllib.request.urlopen(req, timeout=35) as response:
            data = response.read(40_000_001)
    except Exception as error:
        if not edge: raise
        print("Edge Store package unavailable:",repr(error),flush=True)
        print("Falling back to official Chrome Store build on Edge; not the Edge Store package.",flush=True)
        return download_extension(directory,browser_version,edge=False)
    if len(data)>40_000_000 or data[:4]!=b"Cr24":
        raise RuntimeError("Official store did not return a bounded CRX package")
    print("Official CRX source:", "Edge Add-ons" if edge else "Chrome Web Store", flush=True)
    print("Official CRX SHA256:", hashlib.sha256(data).hexdigest(), flush=True)
    # zipfile handles the prepended CRX header.
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for member in archive.infolist():
            target = (directory / member.filename).resolve()
            if not target.is_relative_to(directory.resolve()):
                raise RuntimeError("Unsafe archive path")
        archive.extractall(directory)
    return directory

def server_for(source, companions):
    class Handler(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            path = urllib.parse.urlsplit(self.path).path
            if path == "/candidate.user.js":
                content, mime = source, "application/javascript; charset=utf-8"
            elif path.lstrip("/") in companions:
                content, mime = companions[path.lstrip("/")], "application/javascript; charset=utf-8"
            elif path.startswith("/fixture/"):
                content, mime = fixture(path.rsplit("/",1)[1]), "text/html; charset=utf-8"
            else:
                self.send_error(404); return
            self.send_response(200); self.send_header("Content-Type",mime)
            self.send_header("Content-Length",str(len(content)))
            self.send_header("Cache-Control","no-store")
            if path=="/fixture/ocr-csp":
                self.send_header("Content-Security-Policy","default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: 'self'; worker-src blob:; connect-src 'self'")
            self.end_headers()
            self.wfile.write(content)
        def log_message(self,*args): pass
    server = http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    return server

async def bounded(awaitable, seconds=8):
    return await asyncio.wait_for(awaitable, timeout=seconds)

async def enable_user_scripts(context, worker, extension_id):
    # Public browser settings UI, not extension internal storage mutation.
    settings = await context.new_page()
    scheme = "edge" if getattr(context,"_tm_edge",False) or extension_id == "iikmkjmpaadaobahmlepeloendndfphd" else "chrome"
    await settings.goto(scheme+"://extensions/?id="+extension_id, wait_until="domcontentloaded")
    try:
        await settings.locator("#allow-user-scripts, #allowUserScripts").first.wait_for(timeout=5000)
        row = settings.locator("#allow-user-scripts, #allowUserScripts").first
        toggle = row.locator("cr-toggle")
        if await toggle.count():
            if await toggle.first.get_attribute("aria-pressed") != "true" and not await toggle.first.evaluate("(el)=>!!el.checked"):
                await toggle.first.click()
        else:
            if not await row.evaluate("(el)=>!!el.checked"):
                await row.click()
    except PlaywrightTimeout:
        # Older Chromium uses the global Developer mode toggle.
        await settings.goto(scheme+"://extensions/",wait_until="domcontentloaded")
        toggle = settings.locator("#devMode")
        if await toggle.count() and not await toggle.evaluate("(el)=>!!el.checked"):
            await toggle.click()
    finally:
        await settings.close()
    for _ in range(20):
        try:
            if await bounded(worker.evaluate("async () => { try { await chrome.userScripts.getScripts(); return true; } catch(e) { return false; } }"),3):
                return
        except Exception:
            pass
        await asyncio.sleep(.25)
    raise RuntimeError("Allow User Scripts was not enabled; check real extension settings")

async def install(context, base, extension_id, filename="candidate.user.js"):
    # TM 5.5.1 on recent Chromium no longer reliably intercepts raw .user.js
    # navigation. The official dashboard Utilities > Import from URL is used
    # instead (FAQ Q106); this exercises the normal installation pipeline.
    origin="chrome-extension://"+extension_id+"/"
    tab=await context.new_page()
    await tab.goto(origin+"options.html#nav=utils",wait_until="domcontentloaded",timeout=15000)
    await asyncio.sleep(1.5)
    fields=tab.locator("input:visible")
    chosen=None
    for field in await fields.all():
        data=await field.evaluate("""e => {
            const type=e.type||'text';
            const ancestors=[];
            for(let p=e.parentElement,i=0;p&&i<5;p=p.parentElement,i++){
                ancestors.push({text:(p.innerText||'').trim().slice(0,180),
                    buttons:Array.from(p.querySelectorAll('button,input[type=button],input[type=submit]')).map(b=>b.innerText||b.value||b.title).slice(0,8)});
            }
            return {id:e.id,name:e.name,type,placeholder:e.placeholder,title:e.title,ancestors};
        }""")
        if data["type"] in ("url","text"): print("Utilities input:",data["id"],flush=True)
        if data["type"] not in ("url","text","search"):
            continue
        hint=" ".join(str(data.get(k,"")) for k in ("id","name","placeholder","title"))
        near=any(re.search(r"import|url",p["text"],re.I) and
            any(re.search(r"install|import",v or "",re.I) for v in p["buttons"])
            for p in data["ancestors"][:4])
        if re.search(r"import.*url|url.*import",hint,re.I) or near or data["type"]=="url":
            chosen=field
            break
    if chosen is None:
        raise RuntimeError("Utilities Import from URL field not found")
    await chosen.fill(base+"/"+filename)
    # Prefer the nearest visible install/import button in the same UI row.
    button=None
    for depth in range(1,6):
        parent=chosen.locator("xpath="+"/".join([".."]*depth))
        possible=parent.locator("button:visible,input[type=button]:visible,input[type=submit]:visible")
        for control in await possible.all():
            label=await control.evaluate("e=>(e.innerText||e.value||e.title||'').trim()")
            if re.fullmatch(r"Install|Import",label,re.I):
                button=control
                break
        if button:break
    if button is None:
        raise RuntimeError("Utilities Import from URL button not found")
    print("Importing via dashboard",flush=True)
    await button.click(timeout=10000)
    deadline=time.monotonic()+25
    while time.monotonic()<deadline:
        for page in context.pages:
            if not page.url.startswith(origin):
                continue
            control=page.locator("input.install:visible, button.install:visible, input[value='Reinstall']:visible, input[value='Update']:visible")
            if "ask.html" in page.url or "confirm" in page.url:
                if not await control.count():
                    control=page.locator("input[value='Install']:visible")
                if not await control.count():
                    control=page.get_by_role("button",name=re.compile(r"^(Install|Reinstall|Update)$",re.I))
            if await control.count() and await control.first.is_visible():
                print("Confirming installation:",page.url.split("?")[0],flush=True)
                await control.first.click(timeout=10000)
                await asyncio.sleep(1.5)
                return
        await asyncio.sleep(.25)
    print("No confirmation control found; require positive runtime version proof",flush=True)
    print("Open pages:",[p.url.split("?")[0] for p in context.pages],flush=True)

VERSION_PROBE = """({requestEvent,responseEvent,nonce}) => {
    const rows=[];
    const handler=e=>{try{const row=JSON.parse(e.detail);if(row.request===nonce)rows.push(row);}catch{}};
    document.addEventListener(responseEvent,handler);
    document.dispatchEvent(new CustomEvent(requestEvent,{detail:nonce}));
    document.removeEventListener(responseEvent,handler);
    return {rows,readyState:document.readyState,marker:!!document.getElementById('tm-shared-floating-menu'),
            heartbeat:window.tmTest||null,ocr:!!document.getElementById('tm-image-ocr-all')};
}"""

async def probe(page):
    return await bounded(page.evaluate(VERSION_PROBE,{
        "requestEvent":REGISTRY_REQUEST,"responseEvent":REGISTRY_RESPONSE,
        "nonce":"native-e2e-"+str(time.monotonic_ns())}),6)


async def recognition_test(context, base, expected):
    page=await context.new_page()
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)[:300]))
    page.on("console",lambda msg: print("BROWSER:",msg.text[:300],flush=True) if msg.type=="error" else None)
    await page.goto(base+"/fixture/ocr",wait_until="load",timeout=20000)
    # Do not confuse an installed but inactive bundle with a successful test.
    for _ in range(60):
        state=await probe(page)
        versions=[r.get("version") for r in state["rows"] if r.get("name")==NAME and not r.get("bundledIn")]
        ocr=[r for r in state["rows"] if r.get("name")=="Image Text OCR" and r.get("bundledIn")==expected]
        if versions==[expected] and len(ocr)==1 and state["ocr"]:break
        await asyncio.sleep(.25)
    else:
        raise RuntimeError("Bundle or OCR module not active: "+repr(state))
    # The automatic control must appear without the selection action.
    if await page.locator('[data-tm-image-ocr="panel"]').count():
        raise RuntimeError("Unexpected passive recognition")
    button=page.locator('[data-tm-image-ocr="controls"] button').first
    await button.wait_for(timeout=10000)
    await button.click()
    panel=page.locator('[data-tm-image-ocr="panel"]').first
    await panel.wait_for(timeout=200000)
    result=await panel.inner_text(timeout=5000)
    print("Actual OCR result:",repr(result),flush=True)
    if not re.search(r"OCR\s+REGRESSION\s+TEST",result,re.I):
        raise RuntimeError("Real OCR output did not contain expected text: "+result[:500])
    await button.click()
    if await panel.is_visible():raise RuntimeError("Collapse failed")
    await button.click()
    if not await panel.is_visible():raise RuntimeError("Reopen failed")
    if await panel.inner_text()!=result:raise RuntimeError("Cached result changed")
    await button.click()
    await page.locator("#tm-image-ocr-all").evaluate("(el)=>el.click()")
    if not await panel.is_visible():
        await panel.wait_for(timeout=10000)
    result2=await panel.inner_text()
    if result2!=result:raise RuntimeError("Full-page recognition result changed")
    return {"status":"PASS","version":expected,"recognized":result,"collapseReopen":"PASS","fullPage":"PASS","pageErrors":errors}

async def isolated_test(context,base):
    helper_url="https://christorng.idv.tw/TampermonkeyScripts/ImageOCR.html"
    helper=pathlib.Path(__file__).resolve().parent.parent.joinpath("ImageOCR.html").read_bytes()
    await context.route(helper_url+"*",lambda route:route.fulfill(status=200,content_type="text/html",body=helper))
    page=await context.new_page()
    await page.goto(base+"/fixture/ocr-csp",wait_until="load",timeout=20000)
    button=page.locator('[data-tm-image-ocr="controls"] button').first
    await button.wait_for(timeout=15000)
    await button.click()
    fallback=page.get_by_role("button",name="另開本機辨識")
    await fallback.wait_for(timeout=110000)
    print("Restricted fixture error:",await page.locator('[data-tm-image-ocr="panel"]').inner_text(),flush=True)
    async with page.expect_popup(timeout=15000) as popup:
        await fallback.click()
    helper_page=await popup.value
    await page.locator('[data-tm-image-ocr="panel"]').get_by_text(re.compile(r"OCR\s+REGRESSION\s+TEST",re.I)).wait_for(timeout=220000)
    print("Isolated OCR result:",await page.locator('[data-tm-image-ocr="panel"]').inner_text(),flush=True)
    await helper_page.close()
    return "PASS"

async def script_gate_test(context, base, expected):
    """Exercise the real TM sandbox, registry events and native reload storage.

    The VM panel test exercises trusted clicks and draft saving. Seed precisely
    the same local record here rather than contact the diagnostics pairing API.
    """
    url=base+"/fixture/ocr"
    key="tm-webdiag:execution:v1"
    page=await context.new_page()
    other=None
    async def wait_state(tab, enabled):
        for _ in range(60):
            state=await probe(tab)
            bundles=[r for r in state["rows"] if r.get("name")==NAME and not r.get("bundledIn")]
            diagnostics=[r for r in state["rows"] if r.get("name")=="Web Diagnostics"]
            if (len(bundles)==1 and bundles[0].get("version")==expected
                and bundles[0].get("control")=={"protocol":1,"enabled":enabled,"scope":"top"}
                and len(diagnostics)==1 and diagnostics[0].get("control",{}).get("enabled") is True
                and state["ocr"] is enabled):
                if not enabled and (state["marker"] or any(r.get("bundledIn") for r in state["rows"])):
                    raise RuntimeError("Gated bundle performed feature initialization: "+repr(state))
                if not await tab.locator("#tm-webdiag-toggle").count():
                    await asyncio.sleep(.25);continue
                return state
            await asyncio.sleep(.25)
        raise RuntimeError("Native script gate did not reach expected state: "+repr(state))
    try:
        await page.goto(url,wait_until="load",timeout=20000)
        initial=await wait_state(page,True)
        known=[json.dumps([r["namespace"],r["name"],r.get("bundledIn") is not None],ensure_ascii=False,separators=(",",":")) for r in initial["rows"]]
        await page.evaluate("([key,state])=>sessionStorage.setItem(key, JSON.stringify(state))",
                            [key,{"url":url,"all":True,"overrides":[],"known":known}])
        await page.reload(wait_until="load",timeout=20000)
        await wait_state(page,False)
        other=await context.new_page()
        await other.goto(url,wait_until="load",timeout=20000)
        await wait_state(other,True)
        overrides=[[json.dumps([r["namespace"],r["name"],r.get("bundledIn") is not None],ensure_ascii=False,separators=(",",":")),True]
                   for r in initial["rows"] if r.get("name") in (NAME,"Image Text OCR")]
        await page.evaluate("([key,state])=>sessionStorage.setItem(key, JSON.stringify(state))",
                            [key,{"url":url,"all":True,"overrides":overrides,"known":known}])
        await page.reload(wait_until="load",timeout=20000)
        selective=await wait_state(page,True)
        siblings=[r for r in selective["rows"] if r.get("bundledIn") and r.get("name")!="Image Text OCR"]
        if not siblings or any(r.get("control",{}).get("enabled") is not False for r in siblings):
            raise RuntimeError("Selective bundle restore did not gate sibling modules: "+repr(selective))
        await page.evaluate("key=>sessionStorage.removeItem(key)",key)
        await page.reload(wait_until="load",timeout=20000)
        await wait_state(page,True)
        return "PASS"
    finally:
        await page.close()
        if other:await other.close()


async def run_ocr(args,source,expected,server):
    async with async_playwright() as playwright:
        executable=playwright.chromium.executable_path
        version_text=subprocess.check_output([executable,"--version"],text=True).strip()
        browser_version=re.search(r"\d+\.\d+\.\d+\.\d+",version_text).group()
        with tempfile.TemporaryDirectory(prefix="native-ocr-") as tmp:
            directory=pathlib.Path(tmp)
            extension=download_extension(directory/"extension",browser_version)
            manifest=json.loads((extension/"manifest.json").read_text(encoding="utf-8"))
            if manifest.get("version")!="5.5.1":raise RuntimeError("Unexpected TM version: "+repr(manifest.get("version")))
            context=await playwright.chromium.launch_persistent_context(str(directory/"profile"),executable_path=executable,headless=False,args=["--disable-extensions-except="+str(extension),"--load-extension="+str(extension),"--no-first-run","--lang=en-US"])
            try:
                worker=None
                for _ in range(60):
                    for w in context.service_workers:
                        if not w.url.startswith("chrome-extension://"):continue
                        try:
                            name=await bounded(w.evaluate("() => chrome.runtime.getManifest().name.replace(/__MSG_(.+?)__/g, (_, key) => chrome.i18n.getMessage(key))"),3)
                            if "tampermonkey" in name.lower():
                                worker=w;break
                        except Exception:pass
                    if worker:break
                    await asyncio.sleep(.5)
                if not worker:raise RuntimeError("Tampermonkey did not start")
                extension_id=urllib.parse.urlsplit(worker.url).hostname
                runtime=await worker.evaluate("() => chrome.runtime.getManifest().version")
                await enable_user_scripts(context,worker,extension_id)
                base="http://127.0.0.1:"+str(server.server_port)
                await install(context,base,extension_id)
                await install(context,base,extension_id,"WebDiagnostics.user.js")
                gate=await script_gate_test(context,base,expected)
                result=await recognition_test(context,base,expected)
                result["restrictedCspFallback"]=await isolated_test(context,base)
                result["nativeScriptGate"]=gate
                result.update({"browser":version_text,"tampermonkey":runtime})
                return result
            finally:
                try:await bounded(context.close(),8)
                except Exception:pass

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("script",type=pathlib.Path)
    parser.add_argument("--output",default="native-ocr-result.json")
    args=parser.parse_args()
    source=args.script.read_bytes()
    expected=re.search(rb"^// @version\s+(\S+)",source,re.M).group(1).decode()
    diagnostics=pathlib.Path(__file__).resolve().parent.parent.joinpath("src/WebDiagnostics.user.js").read_bytes()
    server=server_for(source,{"WebDiagnostics.user.js":diagnostics})
    try:
        result=asyncio.run(run_ocr(args,source,expected,server))
    except Exception as error:
        result={"status":"FAIL","version":expected,"error":f"{type(error).__name__}: {error}"}
    finally:
        server.shutdown();server.server_close()
    print(json.dumps(result,ensure_ascii=False),flush=True)
    pathlib.Path(args.output).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
    return 0 if result["status"]=="PASS" else 1

if __name__=="__main__":
    raise SystemExit(main())
