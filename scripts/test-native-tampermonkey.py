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
SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"><rect width="600" height="300" fill="white"/><text x="20" y="70" font-size="30">OCR regression fixture</text></svg>'
IMAGE = "data:image/svg+xml," + urllib.parse.quote(SVG)

def fixture(kind):
    body = "<main><h1>Native userscript startup</h1><p>English article content.</p><pre>Example formatted English content.\nSecond line.</pre></main>"
    if kind == "images":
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
            self.send_header("Cache-Control","no-store"); self.end_headers()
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

async def measure(context, base, kind, expected, expected_ocr, companions):
    page=await context.new_page()
    errors=[]
    page.on("pageerror",lambda err: errors.append(str(err)[:300]))
    session=await context.new_cdp_session(page)
    await session.send("Performance.enable")
    started=time.monotonic()
    result={"fixture":kind,"version":expected,"status":"FAIL","pageErrors":errors}
    try:
        if kind=="github":
            # Reproduce host-specific matching without live web traffic, cookies,
            # account data, or a network dependency on the reported website.
            await page.route("https://github.com/**",lambda route:route.fulfill(status=200,content_type="text/html",body=fixture("github")))
            target="https://github.com/deepbeepmeep/WanGP/blob/main/docs/SPATIAL_UPSAMPLERS.md"
        else:
            target=base+"/fixture/"+kind
        expected_companions={}
        for data in companions.values():
            header=data.split(b"// ==/UserScript==",1)[0].decode("utf-8")
            def values(key): return re.findall(r"^// @"+key+r"\s+([^\r\n]+)",header,re.M)
            matches=values("match")+values("include")
            excludes=values("exclude")+values("exclude-match")
            if any(fnmatch.fnmatchcase(target,pattern.strip()) for pattern in matches) and not any(fnmatch.fnmatchcase(target,pattern.strip()) for pattern in excludes):
                expected_companions[values("name")[0].strip()]=values("version")[0].strip()
        result["expectedCompanions"]=expected_companions
        await page.goto(target,wait_until="load",timeout=15000)
        result["loadSeconds"]=round(time.monotonic()-started,3)
        deadline=time.monotonic()+15
        while True:
            observation=await probe(page)
            versions=[r.get("version") for r in observation["rows"] if r.get("name")==NAME and not r.get("bundledIn")]
            ocr=[r for r in observation["rows"] if r.get("name")=="Image Text OCR"]
            observed_names={r.get("name") for r in observation["rows"]}
            observed_companions={r.get("name"):r.get("version") for r in observation["rows"] if not r.get("bundledIn")}
            ready=versions==[expected] and observation["marker"] and (not expected_ocr or (len(ocr)==1 and observation["ocr"])) and all(observed_companions.get(name)==version for name,version in expected_companions.items())
            if ready or time.monotonic()>deadline: break
            await asyncio.sleep(.25)
        result["observedVersions"]=versions
        result["observedScripts"]=sorted(observed_names)
        result["ocrMenuPresent"]=observation["ocr"]
        result["ocrRegistrations"]=ocr
        result["menuPresent"]=observation["marker"]
        if not ready:
            raise RuntimeError("Missing expected runtime registrations or OCR menu; got "+repr(result["observedScripts"]))
        async def metrics():
            reply=await bounded(session.send("Performance.getMetrics"),6)
            return {m["name"]:m["value"] for m in reply["metrics"]}
        await asyncio.sleep(1)
        initial=await metrics()
        begin=await probe(page)
        samples=[]
        for _ in range(5):
            t=time.monotonic()
            await asyncio.sleep(1.5)
            current=await metrics()
            state=await probe(page)
            elapsed=time.monotonic()-t
            samples.append(round((current.get("TaskDuration",0)-initial.get("TaskDuration",0))/max(elapsed,.01),3))
            initial=current
        result["mainThreadBusyFractions"]=samples
        result["heartbeatDelta"]=(state.get("heartbeat") or {}).get("beats",0)-(begin.get("heartbeat") or {}).get("beats",0)
        result["maxHeartbeatGapMs"]=(state.get("heartbeat") or {}).get("maxGap")
        if any(a>.8 and b>.8 for a,b in zip(samples,samples[1:])):
            raise RuntimeError("Sustained renderer main-thread saturation")
        if result["heartbeatDelta"]<15:
            raise RuntimeError("Page heartbeat stalled")
        result["status"]="PASS"
    except Exception as error:
        result["error"]=f"{type(error).__name__}: {error}"
    finally:
        print(json.dumps(result,ensure_ascii=False),flush=True)
        try: await bounded(page.close(),5)
        except Exception: pass
    return result

async def run(args, directory, source, expected, server, companions):
    async with async_playwright() as playwright:
        executable=args.browser or playwright.chromium.executable_path
        version_text=args.browser_version or subprocess.check_output([executable,"--version"],text=True).strip()
        browser_version=re.search(r"\d+\.\d+\.\d+\.\d+",version_text).group()
        extension=pathlib.Path(args.extension_dir).resolve() if args.extension_dir else (None if args.edge_policy else download_extension(directory/"extension",browser_version,edge=args.edge_bootstrap))
        manifest=json.loads((extension/"manifest.json").read_text(encoding="utf-8")) if extension else {}
        print(json.dumps({"browser":version_text,"extensionManifestVersion":manifest.get("version"),"extensionName":manifest.get("name"),"candidate":expected,"sha256":hashlib.sha256(source).hexdigest()}),flush=True)
        if args.expect_tm and extension and manifest.get("version")!=args.expect_tm:
            raise RuntimeError("Wrong Tampermonkey release: "+str(manifest.get("version")))
        launch_args=["--no-first-run","--lang=en-US"]
        if args.edge_bootstrap:
            # Keep installation and measurement in the original browser
            # process. Developer-tools installed extensions are session scoped.
            base="http://127.0.0.1:"+str(server.server_port)
            expected_companions={}
            for kind in ("plain","images","dynamic","github"):
                target=("https://github.com/deepbeepmeep/WanGP/blob/main/docs/SPATIAL_UPSAMPLERS.md" if kind=="github" else base+"/fixture/"+kind)
                expected_companions[kind]={}
                for data in companions.values():
                    header=data.split(b"// ==/UserScript==",1)[0].decode("utf-8")
                    def values(key): return re.findall(r"^// @"+key+r"\s+([^\r\n]+)",header,re.M)
                    if any(fnmatch.fnmatchcase(target,p.strip()) for p in values("match")+values("include")) and not any(fnmatch.fnmatchcase(target,p.strip()) for p in values("exclude")+values("exclude-match")):
                        expected_companions[kind][values("name")[0].strip()]=values("version")[0].strip()
            config={"base":base,"browser":version_text,"expected":expected,"expectTm":args.expect_tm or manifest["version"],"expectedOcr":b"BEGIN BUNDLED ImageTextOCR" in source,"expectedCompanions":expected_companions,"filenames":["candidate.user.js",*companions],"output":str(pathlib.Path(args.output).resolve())}
            config_path=directory/"edge-test.json"
            config_path.write_text(json.dumps(config),encoding="utf-8")
            helper=pathlib.Path(__file__).with_name("bootstrap-edge-extension.cjs")
            result=await asyncio.to_thread(subprocess.run,["node",str(helper),executable,str(directory/"profile"),str(extension),str(config_path)],timeout=360)
            if not pathlib.Path(args.output).exists():
                raise RuntimeError("Same-session Edge setup failed; see Puppeteer log (exit "+str(result.returncode)+")")
            return result.returncode
        if args.edge_policy or args.edge_bootstrap:
            launch_args += ["--no-default-browser-check"]
        else:
            launch_args += ["--disable-extensions-except="+str(extension),"--load-extension="+str(extension)]
        context=await playwright.chromium.launch_persistent_context(
            str(directory/"profile"),executable_path=executable,headless=False,args=launch_args,
            ignore_default_args=["--disable-extensions","--disable-background-networking","--disable-component-update"] if (args.edge_policy or args.edge_bootstrap) else None)
        context._tm_edge=args.edge_policy or args.edge_bootstrap
        try:
            if args.edge_policy:
                # Opening the extension UI also wakes a dormant MV3 service worker.
                page=await context.new_page()
                try: await page.goto("edge://extensions/",wait_until="domcontentloaded",timeout=15000)
                except Exception: pass
            worker=None
            deadline=time.monotonic()+(150 if args.edge_policy else 40)
            while time.monotonic()<deadline and worker is None:
                for w in context.service_workers:
                    if not w.url.startswith("chrome-extension://"): continue
                    try:
                        name=await bounded(w.evaluate("() => chrome.runtime.getManifest().name.replace(/__MSG_(.+?)__/g, (_, key) => chrome.i18n.getMessage(key))"),3)
                        if "tampermonkey" in name.lower():
                            worker=w;break
                    except Exception: pass
                if worker is None:
                    # A policy-installed MV3 extension may already be on disk
                    # while its service worker is dormant. Open its own UI.
                    if args.edge_policy and not getattr(args,"woke_extension",False):
                        installed=directory/"profile"/"Default"/"Extensions"/"iikmkjmpaadaobahmlepeloendndfphd"
                        if installed.exists() and any(installed.iterdir()):
                            args.woke_extension=True
                            try:
                                ui=await context.new_page()
                                await ui.goto("chrome-extension://iikmkjmpaadaobahmlepeloendndfphd/options.html",wait_until="domcontentloaded",timeout=8000)
                            except Exception: pass
                    await asyncio.sleep(.5)
            if worker is None:
                if args.edge_policy:
                    for url in ("edge://policy/","edge://extensions/"):
                        try:
                            diagnostic=await context.new_page()
                            await diagnostic.goto(url,wait_until="domcontentloaded",timeout=8000)
                            await asyncio.sleep(1)
                            details=await diagnostic.evaluate("""() => {
                                const lines=[];
                                function visit(root){for(const e of root.querySelectorAll('*')){
                                    if(e.shadowRoot)visit(e.shadowRoot);
                                    if(e.children.length===0&&e.innerText)lines.push(e.innerText.trim());
                                }}
                                visit(document);return lines.filter(Boolean).join(' | ').slice(0,10000);
                            }""")
                            print(url,details,flush=True)
                            await diagnostic.close()
                        except Exception as e: print("Policy diagnostics:",str(e)[:300],flush=True)
                raise RuntimeError("Tampermonkey extension did not start")
            extension_id=urllib.parse.urlsplit(worker.url).hostname
            runtime=await bounded(worker.evaluate("() => ({name: chrome.runtime.getManifest().name.replace(/__MSG_(.+?)__/g, (_, key) => chrome.i18n.getMessage(key)), version: chrome.runtime.getManifest().version})"),8)
            print("Running extension:",extension_id,runtime,flush=True)
            if args.expect_tm and runtime["version"]!=args.expect_tm:
                raise RuntimeError("Wrong running Tampermonkey version: "+runtime["version"])
            if "tampermonkey" not in runtime["name"].lower():
                raise RuntimeError("Running extension is not Tampermonkey")
            await enable_user_scripts(context,worker,extension_id)
            base="http://127.0.0.1:"+str(server.server_port)
            await install(context,base,extension_id)
            for filename in companions:
                await install(context,base,extension_id,filename)
            expected_ocr=b"BEGIN BUNDLED ImageTextOCR" in source
            results=[]
            for kind in ("plain","images","dynamic","github"):
                results.append(await measure(context,base,kind,expected,expected_ocr,companions))
                if results[-1]["status"]!="PASS": break
            pathlib.Path(args.output).write_text(json.dumps({"extension":runtime,"browser":version_text,"results":results},indent=2,ensure_ascii=False),encoding="utf-8")
            return 0 if len(results)==4 and all(r["status"]=="PASS" for r in results) else 1
        finally:
            try: await bounded(context.close(),8)
            except Exception: pass

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("script",type=pathlib.Path)
    parser.add_argument("--extension-dir",help="Unpacked official Tampermonkey release; otherwise download from official store")
    parser.add_argument("--browser",help="Path to the browser executable")
    parser.add_argument("--browser-version",help="Browser product/version from the executable file metadata on Windows")
    parser.add_argument("--expect-tm",help="Require an exact Tampermonkey version")
    parser.add_argument("--companion",type=pathlib.Path,action="append",default=[])
    parser.add_argument("--edge-policy",action="store_true",help="Use the Edge extension preinstalled by the test runner enterprise policy")
    parser.add_argument("--edge-bootstrap",action="store_true",help="Install official Edge extension with the developer-tools API in a fresh test profile")
    parser.add_argument("--output",default="native-tm-result.json")
    args=parser.parse_args()
    source=args.script.read_bytes()
    expected=re.search(rb"^// @version\s+(\S+)",source,re.M).group(1).decode()
    companions={p.name:p.read_bytes() for p in args.companion}
    server=server_for(source,companions)
    try:
        with tempfile.TemporaryDirectory(prefix="native-tm-",ignore_cleanup_errors=True) as tmp:
            return asyncio.run(run(args,pathlib.Path(tmp),source,expected,server,companions))
    except Exception as error:
        result={"status":"SETUP_BLOCKED","candidate":expected,"error":f"{type(error).__name__}: {error}"}
        print(json.dumps(result),flush=True)
        pathlib.Path(args.output).write_text(json.dumps(result,indent=2),encoding="utf-8")
        return 2
    finally:
        server.shutdown();server.server_close()

if __name__=="__main__":
    raise SystemExit(main())
