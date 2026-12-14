# Real Tampermonkey regression testing

Existing Node DOM harness and direct Chromium --dump-dom tests remain useful for fast unit and layout checks. They do not exercise actual extension installation, metadata, grants, sandbox, timing or cross-script interactions.

The Real Tampermonkey browser tests workflow installs Playwright's Chromium and loads the real Chrome Web Store MV3 Tampermonkey package into an isolated persistent profile. It explicitly enables Allow User Scripts, installs the exact checkout's .user.js files through the Tampermonkey install UI, and verifies the version registry and behavior. It saves screenshots, DOM, console and Playwright trace even on failure. No production scripts are modified by the harness. The Chrome Web Store download is recorded with its hash and version; the current Playwright version is logged. Pin validated versions once the first run succeeds.

Initial migration:
- RedirectUrls and RedditHideAppPopup: real browser navigation and metadata matching at replayed original origins.
- RedditHideAppPopup: synthetic blocking prompt and scroll recovery with real extension.
- SharedMenuAllInOne, FullscreenGameView and ResponsiveScrollIndicator: combined narrow-viewport control smoke test, real registry and hit-testing.
- All remaining existing scenarios: retained at their existing coverage level, not yet migrated. In particular OCR recognition, native Edge translation, diagnostics reporting, Cloudflare challenge and cross-origin iframe handoff still need dedicated real-extension assertions.

Do not equate a registry response, successful installation, or a replayed page with full behavioral coverage. Add assertions for the original regression before closing each migration. Desktop Chromium with a narrow viewport is not Android Edge. Replays are not live-site tests; real public pages should be checked separately where access is available. Use isolated profiles, never personal credentials or automatic diagnostic upload. Do not run the bundle and its standalone members together except in an explicit duplicate-install regression. Keep unit tests as well; migrating is additive.

Local execution (after installing Playwright and its Chromium): set TM_EXTENSION_DIR to the unpacked official extension directory, then run node --test scripts/test-real-tampermonkey.js in a graphical environment (or xvfb-run on Linux). Setting TM_E2E_REQUIRED=1 makes missing extension configuration fail rather than skip. CI always sets it.

For every production userscript change: run relevant existing tests AND real-Tampermonkey behavioral regression(s), inspect trace/screenshots and report exact coverage and failures. A missing or failed extension test is not a pass; do not claim the real browser has been verified. Add missing regression cases rather than repeatedly asking the owner to reproduce problems that a fixture can reproduce.
