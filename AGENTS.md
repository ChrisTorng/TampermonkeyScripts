# Project Agent Guide (AGENTS.md)

This repository hosts various Tampermonkey user scripts. Follow these rules to keep them consistent.

## 1. Script versioning
- Whenever any `.user.js` script changes, **update its metadata `@version`**. Every subsequent content change, including another commit on an existing PR after a user has installed or tested the earlier build, **must increment the numeric version again**. Tampermonkey must recognize each changed script as an update; never publish two different builds with the same `@version`.
- **Format**: `YYYY-MM-DD_Major.Minor.Patch` (e.g., `2025-11-30_1.0.0`). Fetch the current date programmatically; do not guess.

## 2. Documentation sync
- Keep **[README.md](README.md)** script entries concise—brief descriptions only, avoid unnecessary detail.
- For every script addition, update, or removal, review and adjust **README.md** so the script list stays accurate while remaining concise.
- Keep each script’s Tampermonkey `@description` in sync with its **README.md** entry; update the metadata whenever README descriptions change.
- Update **[TestCases.md](TestCases.md)** when site-specific scripts change so their test URLs remain aligned. **Site-agnostic scripts do not require TestCases entries.**
- **index.html**, **TestCases.html**, and **CurrentUpdates.html** are generated output and must not be committed (they are gitignored). CI and Vercel run `npm run generate:index` (via `scripts/generate-index.js`) to rebuild them from Markdown and convert documentation and raw GitHub links to relative paths. Run the command locally only for testing; ensure generated files stay untracked.

## 3. Language
- All code, comments, and documentation in this repository must be written in **English**.

## 4. Communication
- Communicate with users in Traditional Chinese using Taiwan phrasing unless they explicitly request another language.

## 5. Automated testing
- When a captured-page item in **[TestCases.md](TestCases.md)** has enough local data to validate script behavior, add or maintain an automated test for it.
- Use the built-in Node test runner in a **VS Code Testing compatible format**:
  - Put tests in `scripts/test-*.js`.
  - Use `node:test` with explicit `test(...)` and/or `describe(...)` blocks so VS Code Testing can discover them.
  - Keep the full suite runnable with `node --test`.
- Prefer runtime-style tests that **inject the userscript into a local DOM harness and assert behavior**. Avoid static string checks when direct execution is feasible.
- Before adding page-wide translation UI, verify an actual benefit on a direct public test URL in the target browser. Opening an iframe URL or passing a DOM mock alone is not proof that browser translation works. Do not expose unverified generic iframe controls. Test DOM observers against self-triggered mutation loops.
- For embedded translations, require an explicit ready message from the child frame with readable text before showing the independent, draggable upper-right **譯↗** action. Keep it document-anchored without sticky scrolling or position persistence; capture DOM rather than reopening the frame URL. Store no reader content on servers. The standalone reader is under /TampermonkeyScripts/ on christorng.idv.tw, not Clipboard Viewer or Vercel. The viewer is a generic content viewer, not a translator. Query parameters must preserve source title and URL; store only HTML snapshots in per-tab sessionStorage after a short cross-origin GM handoff, delete the handoff after import, and use location.replace(source URL) when refresh cannot restore the article. Keep different capture IDs isolated and do not accumulate permanent HTML storage.
- If a script depends on Tampermonkey-specific APIs or browser-only APIs, mock only the minimal surface needed for the test and keep the mocked behavior explicit in the test file.
- Anti-bot, auth-only, or non-HTML captures may still use automated tests, but only for logic that can be validated locally (for example redirect rules, URL decisions, metadata detection, or session behavior). Do not label those cases as full-content coverage unless the content-dependent behavior is actually exercised.
- Keep **[TestCases.md](TestCases.md)** synchronized with the current automated coverage:
  - Mark each listed item with an explicit test status.
  - Use a short reason when coverage is limited, blocked, mocked, or intentionally not direct.

## 6. Shared floating controls
- **Passive OCR screening must not use privileged network access.** During ordinary page load, scrolling, and image observation, inspect only pixels already readable by the browser; keep the manual translation action available if a canvas is tainted. Use anonymous, bounded cross-origin image GET requests only after the user explicitly enables individual or page-wide OCR. Declare specific necessary hosts in `@connect`; do not add wildcard domain authorization or recommend granting all domains. Keep the version metadata check separate from OCR.
- **CSS-first positioning is mandatory.** For controls attached to an image, paragraph, code block, or other content, insert a semantic sibling or use a suitable existing containing block and CSS normal flow, flex/grid, or relative/absolute positioning. Never use JavaScript scroll/resize handlers, animation frames, or repeated geometry reads and style writes to chase an anchor during scrolling. Do not reparent original content unless necessary and verified. Prefer a small in-flow control row over a jittering overlay when outside positioning needs space. Explicitly document any exceptional viewport/drag interaction that cannot be expressed with CSS; do not add exceptions for ordinary content anchors.
- Keep the `≡` menu, its actions, dragging, active-state feedback, and page-CSS isolation consistent across floating-control scripts. Follow [FloatingMenu.md](FloatingMenu.md).
- Edit `src/FloatingMenu.js` as the canonical shared implementation, then run `node scripts/sync-floating-menu.js` to copy it into every participating `.user.js`. Review and test all consumers after any shared change.
- Register each action with a stable key in `FLOATING_MENU_ORDER`; do not depend on userscript startup order. Only the menu handle stores position. A missing or unavailable action must not leave an empty menu visible.
- Keep host exclusions and the site-disable setting coordinated across the menu scripts. Preserve URL-based automatic activation independently of whether the menu is expanded.
- The independent fullscreen entry button follows `≡` document anchoring during pinch zoom, matches its dimensions and translucent styling, and starts 4 px to the left of the `≡` handle's **default** right-edge location, without tracking the menu's current or dragged position. The fullscreen control uses fixed viewport docking on normal scrolling; manual dragging may overlap the menu. Do not place it in `FLOATING_MENU_ORDER` or couple its releases to the five menu scripts; see [FloatingMenu.md](FloatingMenu.md).

## 6a. One-install shared-menu bundle
- The six shared-menu scripts, including Image Text OCR, remain canonical and individually installable. When **any** of those six `.user.js` files or `scripts/shared-menu-all-in-one-updates.js` changes, run `node scripts/build-shared-menu-all-in-one.js --bump` and commit **both** `src/SharedMenuAllInOne.user.js` and `src/SharedMenuAllInOne.meta.js`. The generated bundle must always have a higher `@version` for any content change. CI runs `--check`.
- Never manually edit the generated bundle; do not merge a source-only change that would leave it stale. Do not add duplicate runtime features or user-visible installation popups. The single pinned Tesseract.js dependency used by Image Text OCR may also be required by the generated bundle; initialize its OCR worker only after a user requests recognition. Do not introduce other remote dependencies without explicit approval.
- Runtime dispatch must preserve the independent `@match` and `@exclude` behavior. Keep the single bundle installable alongside six independently *disabled* scripts, not enabled duplicates. Test shared sandbox/grant compatibility before claiming Android Edge success.
- Bundle update notices query **only** merged main metadata once per top-level page load. Never auto-reload, auto-install extension pages, or open tabs without a user gesture. Keep the one-tap installer link and version confirmation visible.

## 7. Short update notes and direct test links
- For every functional change, update **[CurrentUpdates.md](CurrentUpdates.md)**. Keep it **very short**: list each changed `.user.js` with its exact `@version`, a direct repository-relative `src/<name>.user.js` install link, one or two short change notes, and a few direct test URLs with brief expected outcomes. Include a reload instruction if needed. Omit lengthy background, repeated explanations, implementation history, and boilerplate.
- Keep **README.md** linked to CurrentUpdates.md. For shared-source changes, list all synchronized userscripts and explicitly state when they must be updated together.
- **PR descriptions must contain the relevant test page URLs as direct clickable links, with a very short expected-result note for each.** Never require the user to open `TestCases.md`, `CurrentUpdates.md`, or another file to locate test links. Also include direct installation links for **every** modified userscript and the exact versions; supporting Markdown links are optional and never a replacement for direct test links.
- **User-facing completion replies must also provide the applicable test URLs directly**, not only a link to a PR or documentation page. Keep these replies concise.
- Use public pages that demonstrate the change, or a small local fixture where needed. Link local fixtures relatively in the repository and directly from the PR, so they work on deployed previews.
- `CurrentUpdates.html`, `TestCases.html`, and `index.html` remain generated and untracked. Build normally with `npm run generate:index`; never commit them.
- Never invent a preview URL. If a verified deployment URL exists, include it briefly; otherwise use direct source/test URLs without adding placeholder preview links.

## 8. Evidence-first debugging and approved access
- Inspect existing code and already-tested fixes before adding workaround logic. Prefer extending and reusing the same implementation, rather than introducing a website-specific duplicate.
- Do not patch production code from guesses. Capture actual HTTP response HTML or rendered DOM first; distinguish an HTTP response, crawler-extracted article text, a saved browser DOM and a mocked fixture. A mock-only test is not proof that a specific website has the assumed marker.
- For behavior or performance regressions without direct, decisive evidence, reproduce the failure in Playwright before proposing a production change. Prefer the live page with the reported script versions; if live access is blocked, use a sanitized diagnostic DOM replay and explicitly label its limits. Record the failing baseline and the same test after the fix (including stage timings or CPU profiles for stalls). If the result is inconclusive, do not publish a speculative workaround. Native browser translation requires actual browser evidence; a mocked Translator API does not establish that Edge will auto-translate.
- When the current execution environment cannot fetch a public page, report the exact failure. Do not use GitHub Actions, CI runners, Vercel deployment jobs, or any unrelated service to fetch external webpages as a workaround for the assistant's network restrictions. GitHub access is for repository work and ordinary tests/builds only, unless the user explicitly authorizes otherwise.
- Use approved web/browsing capabilities for public pages, or ask the user to switch to a browser-enabled workflow when browser execution is necessary. Do not claim native Android Edge translation is proven solely by passing local DOM tests.

## Pull request completion preference
- For routine owner-requested changes, complete relevant tests and merge the PR into the default branch in the same work session. Do not leave a draft or open PR merely for an additional manual merge approval.
- If an automated check fails, a merge conflict exists, or a substantial safety/data-loss risk is unresolved, report the blocker instead of claiming a merge. State clearly when mobile/browser behavior has only synthetic-test coverage.

## 9. Opt-in cross-site diagnostics and Cloudflare reporting
- Use the generic `src/WebDiagnostics.user.js` and its `cloudflare/web-diagnostics-worker.js` collector instead of creating per-site test pages solely to receive reports. First verify the live browser installation and report button; page navigations must not depend on URL query flags.
- Reports are manually submitted after device pairing. Explicit reports default to public text and viewport reconstruction; both can be disabled, and structure-only mode never reconstructs a screenshot. Strip secrets, form values, URL query strings, scripts, hydration payloads and editable content. Never upload automatically on navigation or leave unauthenticated read access. Expire reports after one day.
- Browser-page JavaScript cannot retrieve prior console logs, browser internal translation decisions, cross-origin iframe DOM or a pixel-faithful screenshot. Report such limits clearly; capture new console/error events only after opt-in or explicit recording-on-reload.
- Before asking for additional tests, query received Cloudflare reports from the associated KV namespace, compare the failing and working pages and change production scripts only on supported evidence. Keep diagnosis separate from production fixes.

## 10. Userscript version registry
- Every installable userscript includes a generated, dependency-free registry block immediately after metadata. After any version bump, regenerate with `registry.inject(source)` from `scripts/userscript-registry.js` or use `node scripts/sync-userscript-registry.js`. Rebuild the bundle after updating any of its six source files. CI verifies exact metadata and registry coverage.
- The registry only responds to a document-local synchronous event request. No DOM changes, network calls, extra permissions, or polling. Web Diagnostics queries on panel open and explicit full report, including captured child frames. Retain standalone and bundled entries separately to reveal duplicates. Page events are untrusted diagnostic evidence; not proof of installed/disabled scripts. Optional JSON import retains only metadata and its import date.

- Web Diagnostics maintains a bounded 30-day recent-version history in its own GM storage. Collect once at the existing delayed snapshot, and during explicit full reports; no new timers, URLs, content, or passive uploads. Only write when the retained metadata changes. Accept plain numeric versions for other repositories, and distinguish recent observations from current execution and installed inventory.

- The same generated registry provides Web Diagnostics execution control (protocol 1). Every script must register before its feature body and return immediately when gated; Web Diagnostics itself is never gated. Keep the generated opening and closing markers intact. The setting lives only in the current tab's sessionStorage, matches the exact top-page URL and applies on reload; no GM grants, network, or permanent site exclusions. Same-origin frames inherit the top-page setting; cross-origin frames and unavailable storage fail open. Tampermonkey's own injection and @require are outside this gate. Sync the companion [Blog Bookmarks userscript](https://github.com/ChrisTorng/blog-bookmarks/blob/main/tampermonkey/BlogBookmarks.user.js) whenever the protocol changes, and bump its version there.
