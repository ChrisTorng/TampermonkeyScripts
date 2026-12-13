# Native Tampermonkey regression testing

The existing Node/DOM and Chromium injection tests are fast unit and integration
tests. They do not run the actual extension. This separate E2E harness installs
the **real** Tampermonkey release in an isolated Chromium profile, serves the
exact installable script over loopback, confirms its installation using the
extension's UI, and checks the version registry on a fresh page. A missing,
disabled, duplicate, or stale version is a failure, not a performance pass.

The fixture matrix includes a plain page, a page with 30 images, and a page with
bounded DOM changes and an iframe. Each test checks the load event, renderer
main-thread task duration through CDP, and independent page heartbeat. Two
consecutive saturated samples or an unresponsive page fail the test. The
process also has an external CI timeout. No privileged diagnostics uploads or
personal browser profiles are used.

## Run locally

Use Python 3.10+ and Playwright. On Windows, use PowerShell:

```powershell
py -m pip install playwright
py -m playwright install chromium
py scripts/test-native-tampermonkey.py src/SharedMenuAllInOne.user.js
```

To require the exact installed extension release, supply its unpacked directory:

```powershell
py scripts/test-native-tampermonkey.py src/SharedMenuAllInOne.user.js --extension-dir "C:\Test\Tampermonkey\5.5.1" --expect-tm 5.5.1
```

Without that argument, the runner downloads the official Chrome Web Store
extension through Google's update service. It logs the browser and extension
versions and hashes the downloaded package and script. It does not redistribute
the proprietary extension. The result is written to native-tm-result.json.
Chromium/Playwright is not necessarily the same build as Edge Dev. Matching the
installed TM version alone does not establish exact Edge compatibility.

## CI and interpretation

The Native Tampermonkey regression workflow compares immutable 1.0.49 and
1.0.53 controls with 1.0.52 and 1.0.55, plus the current checked-out candidate.
All cases use separate disposable profiles. A setup failure (store download,
user-script permission, or installation dialog) is reported as SETUP_BLOCKED
and exits nonzero. A successful fixture run requires positive script version
evidence and a live menu. If the historical bad versions do not reproduce,
do not claim that the actual Edge regression is fixed: investigate the browser
version, TM injection settings and other enabled scripts in a dedicated matching
test profile. A known-bad case failing is useful reproduction evidence, not a
reason to publish that build.

References: [Playwright extension testing](https://playwright.dev/docs/chrome-extensions),
[Chrome extension E2E testing](https://developer.chrome.com/docs/extensions/how-to/test/end-to-end-testing),
[Tampermonkey official managed provisioning](https://www.tampermonkey.net/documentation.php?q=deploying).
The modern Tampermonkey source and internal test suite are not publicly
available; this is a real-extension black-box test, not its proprietary suite.
