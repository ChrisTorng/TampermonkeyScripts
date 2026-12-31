# Test status legend
- `AUTOMATED`: covered by automated runtime tests in `node --test`.
- `LIMITED`: automated coverage is intentionally limited to URL/rule/detection logic because the sample is anti-bot, auth-only, or otherwise unsuitable for full content-driven validation.
- `N/A`: reference sample with no matching userscript behavior expected.

# Unwall in-place translation
- https://unwall.app/www.economist.com/business/2026/12/29/surging-electricity-investment-is-transforming-life-in-the-global-south [TEST_STATUS: LIMITED] (Live article structure and two diagnostic reports; Playwright neutral replay inserts 14 long paragraphs after early mirror creation and checks preserved translation slots. Native Android Edge translation remains unverified.)
- https://www.washingtonpost.com/nation/2026/12/30/california-is-giving-customers-right-speak-human/ [TEST_STATUS: LIMITED] (Live publisher inspected; offline Playwright and Node replay early and late URL normalization and stalled loads, verifying prompt DOM-ready navigation and Back/Forward history. Missing mobile menu/report controls are not reproduced.)
- https://www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html [TEST_STATUS: LIMITED] (Playwright intercepts all requests with neutral fixture HTML and validates normal, early/late canonicalized and stalled loads, prompt DOM-ready navigation, Unwall destination, Back/Forward; actual mobile navigation remains unverified.)
- https://unwall.app/www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (scripts/test-unwall-mirror-browser.js replays the reported 36-paragraph geometry using neutral text, verifies compact mirror bounds and cloned text-slot mapping; scripts/test-unwall-replay-playwright.js replays Chinese-to-English frame reset and protected-inline exception using baseline and current scripts; native Android Edge translation remains unverified.)
- https://unwall.app/www.economist.com/interactive/1843/2026/09/18/cocaine-trafficking-sierra-leone [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (scripts/test-unwall-reader.js checks original images, heading typography, inline links, scroll alignment around large figures, restoration and diagnostics after simulated translation edits in a dynamically written frame. Verify automatic translation on Android Edge separately.)

# Fullscreen Game View
- https://www.daniellowengrub.com/blog/2026/11/29/vnp [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (live device reports show translation stalls with and without fullscreen enabled; DOM regression covers ignoring MathJax glyph mutations and discovering late video; actual native Edge performance remains unverified)
- https://tm-fullscreen-test.christorng.workers.dev/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (public HTML canvas/scroll fixture served from GitHub source by a dedicated Worker; script injection checked with Cloudflare Browser Rendering, native Android Edge requires device testing)
Section note: fullscreen regression tests cover transparent shadowless low-contrast media-anchored icons, ordinary images excluded except for Nitter photo attachments, absence of scroll-driven JS positioning or forced off-screen hiding, media-local mouse/touch dragging, host positioning preservation, native-first behavior, Back-only fallback, photo/video orientation and YouTube Tools isolation. Live Android Edge scrolling and fullscreen permissions still need device confirmation. Nitter-specific tests mock .gallery-video/.attachment overflow:hidden, check preplay IMG and VIDEO poster, single-button preservation across IMG→VIDEO, scroll stability, and actual Chromium hit-testing above the clipped gallery.
- https://arcprize.org/tasks/ls20 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (local DOM-harness validates game control geometry, late game-root hydration, docking, fullscreen fallback, and restoration; live mobile scroll needs device testing)
- https://www.anthropic.com/claude-fable-and-mythos-5-2 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (lazy YouTube iframe mounting and rotation tested with a simulated DOM; live embedded players require device testing)
- https://blog.google/innovation-and-ai/models-and-research/google-deepmind/genie-4-now-available-project-genie/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (public page extraction exposes HTML5 video fallbacks; synthetic clipped HTML5 video and YouTube iframe controls, late insertion, and Android landscape locking tested; actual Google player DOM and Android Edge display remain unverified)
- https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (native video fullscreen, per-video visible control even with a larger off-screen video, top-layer dialog fallback, portrait/landscape, Escape/Back, dynamic insertion and removal tested in DOM harness; actual Android Edge requires device verification)
- https://nitter.tiekoetter.is/cocktailpeanut/status/2124539480925167982 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (device DOM report confirms generic CSS fallback; .is alias modal entry and restoration covered by the DOM harness; Chromium fixture checks page-layer isolation and hit testing; live Edge verification required)
- https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (mocked advertising iframe is excluded from generic fullscreen discovery and may not change its parent layout; real ad and browser reload behavior require live verification)

# Hacker News Comments
Section note: automated tests inject the userscript into a local article DOM and mock the Hacker News Algolia API, per-tab navigation history, search-engine referrers, and query-specific app URLs.
- https://blog.exe.dev/engineering-with-ai [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://openai.com/index/our-decision-on-cursor-following-its-acquisition-by-spacex/ [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (exact URL lookup and cross-origin Tampermonkey request are mocked; live page capture is blocked by an anti-bot challenge)
- https://www.latimes.com/environment/story/2026-08-26/highest-ever-ocean-temperature-measured-as-powerful-el-nino-forms [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (exact URL lookup and button remounting are automated; live content is replaced by an anti-ad-block message)

# RedirectUrls
Section note: X/Twitter runtime tests cover viewer order, shared arrow routing without extra controls, tab-scoped original URLs, one-use explicit return, complete Back/Forward history order, fresh same-URL visits, load-completion navigation, early startup, and challenge-page controls using mocked DOM, history, and Tampermonkey APIs. Live viewer content, Android extension permissions, and native browser history still require device validation. Reddit tests check direct www browsing, old-to-www redirects, old-site login (`reason=lor2`) recovery, and Back navigation without a Reddit account. Login recovery is URL-only/mocked; mobile browser behavior requires live testing.
- https://x.com/cocktailpeanut/status/1860756706357022812 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (redirects to Lightbrd; preserves every visited entry; Back/Forward do not retrigger the original entry, while fresh same-URL visits redirect)
- https://twitter.com/cocktailpeanut/status/1860756706357022812 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (same first viewer; preserves the exact Twitter source URL and per-entry history; reuses the captured X fixture)
- https://lightbrd.com/cocktailpeanut/status/1860756706357022812 [TEST_STATUS: LIMITED] (shared → opens TwStalker without inserting a toolbar; blocked-page startup use mocked DOM; live header layout needs device validation)
- https://twstalker.com/cocktailpeanut/status/1860756706357022812 [TEST_STATUS: LIMITED] (shared → adds the original URL after this viewer; Back returns here; live native history needs device validation)
- https://www.reddit.com/r/robotics/comments/1ps2aw1/in_china_robots_are_now_handling_the_solar_panels/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (remains on www.reddit.com; no third-party redirect)
- https://old.reddit.com/r/linux/comments/1puojsr/the_device_that_controls_my_insulin_pump_uses_the/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (redirects to matching www.reddit.com URL, with a Back-navigation skip)
- https://www.reddit.com/login/?reason=lor2&dest=https%3A%2F%2Fold.reddit.com%2Fr%2Flinux%2Fcomments%2F1puojsr%2Fthe_device_that_controls_my_insulin_pump_uses_the%2F [CONTENT_CLASS: VALID_AUTH_REQUIRED] [TEST_STATUS: LIMITED] (simulated login URL recovers the corresponding www.reddit.com thread; normal login URLs are excluded; no login HTML capture)
- https://github.com/ChrisTorng/TampermonkeyScripts?tab=readme-ov-file [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (redirects to repository home and Back returns here without re-triggering)
- https://arxiv.org/abs/2402.07939v1 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED]
- https://arxiv.org/pdf/2402.07939v1 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED]

# Reddit Hide App Popup
Section note: Node.js runtime DOM-harness tests simulate known and localized Reddit app popups, late injection, scroll-lock recovery, non-app dialogs, and early script startup. The mobile app-blocker DOM is not yet captured from a live session, so Android browser behavior requires manual validation.
- https://www.reddit.com/r/robotics/comments/1ps2aw1/in_china_robots_are_now_handling_the_solar_panels/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (automated runtime tests use synthetic popup and scroll-lock DOM; actual blocking prompt and phone touch scrolling require live validation)

## Archive Today 11 網域實測（全 a，來源衝突已排除）

- [編號 1～11 的原始文章網址、測試步驟與 I/a/X 結果紀錄](ArchiveRedirectOverlapTestCases.md)。使用者實測 11 項皆為 Archive Today；InternetArchive.user.js 已移除重疊 @match。

# Archive Today
- https://nymag.com/intelligencer/article/substack-hamish-mckenzie-emily-sundberg-max-stein.html [TEST_STATUS: LIMITED] (automatic and manual redirect rules tested locally; archive response not verified)
- https://www.404media.co/anyone-can-push-updates-to-the-doge-gov-website-2/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.bloomberg.com/news/articles/2025-11-25/three-years-of-ai-mania-how-chatgpt-reordered-the-stock-market [TEST_STATUS: LIMITED] (redirect rule only; archived content not independently confirmed)
- https://www.economist.com/interactive/christmas-specials/2024/12/21/the-chart-of-everything [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; redirect rule only)
- https://www.ft.com/content/a3eeb268-5daa-4525-858b-eab93b28d3c7 [CONTENT_CLASS: VALID_AUTH_REQUIRED]
- https://www.nature.com/articles/d41586-025-00648-5 [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.newscientist.com/article/2458385-ai-uses-throat-vibrations-to-work-out-what-someone-is-trying-to-say/ [CONTENT_CLASS: VALID_AUTH_REQUIRED]
- https://www.newyorker.com/magazine/2025/02/17/the-long-flight-to-teach-an-endangered-ibis-species-to-migrate [CONTENT_CLASS: VALID_AUTH_REQUIRED]
- https://www.nytimes.com/2024/12/23/health/mpox-spread-congo-kinshasa.html [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; redirect rule only)
- https://www.theatlantic.com/magazine/archive/2025/02/american-loneliness-personality-politics/681091/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.theatlantic.com/health/archive/2015/07/split-brain-research-sperry-gazzaniga/399290/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.wired.com/story/elon-musk-government-young-engineers/ [CONTENT_CLASS: VALID_AUTH_REQUIRED]
- https://www.wsj.com/world/dozens-feared-dead-in-crash-after-passenger-flight-diverts-from-russia-fb2cdf2c [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; redirect rule only)

# Internet Archive
Section note: the Wayback fallback → action uses the shared floating menu and is covered by local DOM tests.
- https://www.lrb.co.uk/the-paper/v47/n01/fraser-macdonald/diary [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.rawstory.com/laura-loomer-vs-elon-musk/ [CONTENT_CLASS: VALID_AUTH_REQUIRED]
- https://www.smh.com.au/business/the-economy/trump-is-changing-the-narratives-on-both-sides-of-the-atlantic-20250310-p5liav.html [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.theverge.com/2025/1/15/24343794/google-workspace-ai-features-free [CONTENT_CLASS: VALID_ARTICLE_CONTENT]

# Previous Internet Archive, now Archive Today, waiting for next sample
- https://www.newyorker.com/news/the-lede/geothermal-power-is-a-climate-moon-shot-beneath-our-feet [CONTENT_CLASS: VALID_AUTH_REQUIRED]

# None
- https://www.nature.com/articles/d41586-025-00264-3 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: N/A] (no matching site-specific script behavior)

# HideBanner
- https://www.infoq.cn/article/mjPeD7eDL2XKNNd6zs3M [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://pansci.asia/archives/380040 [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.inside.com.tw/article/40278-is-taiwan-the-worlds-best-use-case-for-stablecoins [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://www.latimes.com/environment/story/2025-12-18/state-regulators-vote-to-keep-utility-profits-high-angering-customers [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://whatisintelligence.antikythera.org/chapter-02/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://tam.gov.taipei/News_Content.aspx?n=EF86D8AF23B9A85B&sms=F32C4FF0AC5C2801&s=AB8D80ADF566657B [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://tam.gov.taipei/News_Content.aspx?n=EF86D8AF23B9A85B&sms=F32C4FF0AC5C2801&s=EA498826874ED925 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]

# Fix Floating Elements
- https://whatisintelligence.antikythera.org/chapter-02/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT]

# ArticlesExternalNewTab
Section note: automated tests inject the script and mock `GM_openInTab`.
- https://news.ycombinator.com/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING]
- https://www.theneurondaily.com/ [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; URL/link rule only)
- https://www.theneurondaily.com/p/you-can-now-build-agents-and-apps-inside-chatgpt [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; URL/link rule only)
- https://tam.gov.taipei/News_Photo.aspx?n=EF86D8AF23B9A85B&sms=F32C4FF0AC5C2801 [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://tam.gov.taipei/News_Link_pic.aspx?n=B64052C7930D4913&sms=2CF1F5E2E0B96411 [CONTENT_CLASS: VALID_ARTICLE_CONTENT]
- https://wiwi.blog/blog/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED]
- https://paulbourke.net/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (all-link behavior is validated with a local DOM harness)

# AutoOpenNewArticles
Section note: automated tests inject the script and mock `GM_getValue`, `GM_setValue`, and `GM_openInTab`.
- https://tam.gov.taipei/News_Photo.aspx?n=EF86D8AF23B9A85B [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://tam.gov.taipei/News_Link_pic.aspx?n=B64052C7930D4913 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://www.theneurondaily.com/ [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: AUTOMATED] (listing detection and new-item open flow validated with local DOM harness)
- https://www.theneurondaily.com/archive [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: AUTOMATED] (listing detection and new-item open flow validated with local DOM harness)
- https://wiwi.blog/blog/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (listing detection, new-item open flow, and active-tab cache-busting reload validated with local DOM harness)

# Coding Diff Optimizer
- https://chatgpt.com/codex/tasks/task_e_68e41a320a388322a04ba2f35d096cd7 [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; synthetic diff selector on supported Codex URL)
- https://github.com/ChrisTorng/TampermonkeyScripts/pull/7/files [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING]
- https://github.com/ChrisTorng/TampermonkeyScripts/commit/267c2b3f52c428e3b68b9560ed165cb21dfa4602 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING]

# Responsive Scroll Position Indicator
Section note: DOM-harness tests cover painted content, zoom/pan, and page scroll metrics; Chromium checks blank-but-hit-testable collapsed menus, solid gray color without gradient or blur under global dark-mode CSS, flush-right outer markers, and full-screen app scrolling. Android Edge still requires device validation.
- https://www.pangram.com/blog/introducing-pangram-image-1-0 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (collapsed and expanded table-of-contents behavior is simulated in the DOM harness)
- https://mastodon.social/@firefoxwebdevs/115740500373677782 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (nested scroller placement tested in a DOM harness)
- https://indieweb.org/POSSE [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (root marker tested in a DOM harness)

# Translation Crash Guard
Section note: automated tests cover the DOM operation guard with a local harness; Android Edge machine-translation UI still needs manual device validation.
- https://twitterwebviewer.com/?tweet=1860756706357022812 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (target Twitter Viewer page used for the Android Edge auto-translation crash report)

# Translate Preformatted Text
- https://www.daniellowengrub.com/blog/2026/11/29/vnp [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (Android Edge diagnostic captures MathJax containers and repeated long tasks; synthetic runtime test covers ignoring MathJax mutations while retaining ordinary inline-code handling; native translation and performance need device verification)
- https://jack.cab/blog/siterate [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (Android Edge screenshot shows the AI disclosure quote remains English after whole-page translation while manual 譯 works; article text extraction reveals prose with many inline code snippets; a local DOM harness tests the likely blockquote misclassification, not the actual fetched HTML)
- https://www.techspot.com/news/114558-nvidia-deliberately-kept-gpu-prices-high-through-circular.html [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (two live Android Edge Cloudflare reports on 2026-11-18 show html lang=en-US, meta name=google content=notranslate, 17 paragraphs, and no article ancestor translate=no; DOM-harness tests metadata correction and safety; whether native auto-translation restarts needs device verification)
- https://www.crissyfield.de/research/lovable-en/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (public article text verified as English with German site navigation; raw HTML lang unavailable; DOM harness tests a hypothetical de-marked root and preserves mixed site navigation, while native Android Edge auto-translation needs a device check)
- https://www.crissyfield.de/research/lovable/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (public German article provides a genuine-language comparison; generic German prose is mocked in DOM tests, not a live DOM capture)
- https://www.perplexity.ai/hub/blog/perplexity-decider [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (actual 2026-11-17 Android Edge diagnostic report shows English paragraphs in an article under html lang=zh-TW, without ancestor translate=no. Runtime tests verify English source-label correction; real native translation requires Android Edge verification)
- https://www.perplexity.ai/en-GB/hub/blog/teammates-are-agents-for-complex-ongoing-work [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (document-level translate=no and article structure verified in original HTTP HTML; DOM harness covers removal, native Android Edge translation requires device verification)
- https://commandlinesystems.com/magic.txt [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (DOM tests cover automatic eligibility, opt-out and restoration; Chromium checks the plain-text PRE structure, whitespace and indentation in a reproduction; native Android Edge needs verification)
- https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (runtime tests cover linked source URL, isolated per-tab sessionStorage, refresh and location.replace fallback; real Android Edge requires verification)
- https://www.openssh.org/releasenotes.html [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (DOM tests cover release-note conversion and menu anchoring; Chromium checks the reproduced release-note PRE layout, links and indentation; current native Android Edge behavior needs verification)
- tests/SharedFloatingMenuUpdates/index.html [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (runtime tests verify five allowlisted GM_openInTab requests, Chromium tests check the fallback; each Tampermonkey Update is confirmed separately)
- https://claude.ai/artifact/L8qsMc3SorytGW3LA81nYf [CONTENT_CLASS: VALID_AUTH_REQUIRED] [TEST_STATUS: LIMITED] (earlier isolated script confirmed capture/translation via Clipboard Viewer; integrated iframe reader, source title link, and session refresh require Android Edge validation)
Section note: automated tests use representative inline code, preformatted blocks, Mastodon app markers, mobile Wikipedia sections, and the shared floating menu in the local DOM harness; live browser translation still requires manual validation.
- https://aatishb.com/blog/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (DOM harness verifies router-marker detection, late detection, initial/dynamic links, and fragment/external-link preservation; the site-specific fix was confirmed on the user's device, generalized browser translation needs device validation)
- https://aatishb.com/blog/2026/introducing-myriad/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (open from the listing; confirm auto-translation continues with generic router detection)
- https://metasora.com/blog/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (open the first article in the same tab; router detection/link preparation is automated, browser auto-translation needs device validation)
- https://events-3bg.pages.dev/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (open Reusable Components in the same tab; router detection/link preparation is automated, browser auto-translation needs device validation)
- https://github.com/anthropics/fermats-last-theorem [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (inline code replacement is automated; nested scrollport clipping and scrollbar clearance use explicit DOM rectangles and the local browser reproduction below, not a complete live GitHub capture)
- [Local translation and fullscreen controls](tests/ControlButtons/index.html) [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (headless Chromium checks visible and clickable translation controls at left, middle, and right scroll positions, conversion/restoration, and dim fullscreen styling; the frame scheduler and scroll-event delivery are explicit test substitutions)
- https://codex-tool-reference.simonw.chatgpt.site/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (conditional visibility, per-block and page-wide toggling, active styling, and dynamically added blocks are automated; visible-bottom placement, mouse/touch dragging without activation or persistence, scrolling, and resizing use explicit mock rectangles in the DOM harness)
- https://simonwillison.net/2026/Sep/2/claudes-new-system-prompt/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (captured code-only quotations receive per-block translation controls and can be toggled without treating their code as inline content)
- https://simonw.substack.com/p/locating-the-source-of-a-mysterious [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (Chromium checks the article's reproduced nested quote and preformatted structures for identical layout and glyph positions before translation, hard breaks after simulated translation, and original-node restoration; native Edge translation needs device verification)
- https://github.com/okf-memory/okf-agent-memory/blob/main/README.md?plain=1 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (Chromium checks the captured 214-line syntax markup, styling and row alignment before and after simulated translation; DOM tests cover automatic eligibility, fenced code exclusions and restoration; native Android Edge needs verification)
- https://github.com/okf-memory/okf-agent-memory/blob/main/README.md [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (the captured Mermaid container and a simulated renderer frame verify that the diagram and hidden source stay in place when page-wide conversion is used)
- https://en.wikipedia.org/wiki/Parque_Arqueol%C3%B3gico_do_Solst%C3%ADcio [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (Minerva's initial collapse and `hidden="until-found"` keep headings and collapsed geometry while restoring paragraph layout; native Edge translation output requires device verification)
- https://mathstodon.xyz/@tao/117237320796901560 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (captured Mastodon app marker is detected without a host allowlist and its translation opt-out is removed; machine-translation output requires manual validation)
- https://grapheneos.social/@GrapheneOS/117645038299496084 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (captured device DOM informs headingless English post language repair and narrow visual viewport harness; early head metadata logic modeled on the upstream Mastodon status template; native Edge translation and rendering require device verification)
- https://bsky.app/profile/steverattner.bsky.social/post/3n3txzafd7s2j [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (captured response metadata and Android DOM inform early language repair, a hydration overwrite, and route cleanup; native Edge translation requires device verification)

# YouTube Tools
Section note: simulated iframe fullscreen and cross-origin metadata messages are covered by Node DOM-harness tests; browser rotation, parent/child fullscreen event delivery and permission policies require Android Edge validation.
- https://www.anthropic.com/claude-fable-and-mythos-5-2 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (actual page video embed markup was not captured; runtime tests simulate YouTube iframe video metadata, landscape/portrait decisions, orientation locks, native/generic fullscreen and CSS fallback; test both native and script buttons on Android Edge)
- https://www.youtube.com/watch?v=nCg3aXn5F3M [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (desktop/landscape arrow, current-rate and arrow regions are separate; compact overlapping label is used only on narrow portrait touch screens; hover feedback, selected preset highlighting/disabled state and native ratechange synchronization are covered by the DOM harness)
- https://m.youtube.com/watch?v=zeWBx3AePow [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (Android Edge alternative fullscreen, centered one-second speed reveal, native fullscreen control suppression, playback and orientation restoration are covered by the DOM harness; real mobile compositor and touch layout require physical-device verification)
- https://unispace-art.com.tw/teachers/piano-william/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (Breeze lazy-load YouTube embeds; `scripts/test-youtube-embed-gate.js` covers Android-only embedded initialization and `<head>`-less document_start injection, and a live headless Chromium run confirms injected frames no longer throw and render inline identically to baseline; the user-reported black inline embed required device confirmation after the fix)

# Force Mobile View
- https://adventofcode.com/2026/about [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (device report confirms 60em body and runaway width; local DOM harness simulates repeated resize and checks bounded font sizing and manual restoration; native Edge verification required)
- https://commandlinesystems.com/magic.txt [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (document-start viewport and manual restoration/reload covered by DOM tests; generic one-PRE pages also detect tiny ≡ handles for one safe reload; actual Android Edge layout and hit targets need device verification)
Section note: 20 DOM-harness tests cover detection, viewport, rollback, HN listing exclusion, and manual toggle; Android Edge needs verification.
- https://news.ycombinator.com/front?day=2024-11-08 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (Android translated-list simulation verifies no automatic enlargement; live Edge translation needs manual confirmation)
- https://news.ycombinator.com/ [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (Android tiny-text simulation verifies unchanged homepage)
- https://data.stackexchange.com/stackoverflow/query/1926661#graph?t=1 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: LIMITED] (simulated layout; live editor/graph needs verification)
- https://news.ycombinator.com/item?id=46255285 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED]
- https://news.ycombinator.com/item?id=50840628 [TEST_STATUS: AUTOMATED — captured HN CSS/DOM and CSS injection assertions; exact Android Edge auto-dark colors require device verification]
- https://news.ycombinator.com/item?id=50797973 [TEST_STATUS: AUTOMATED — synthetic 901-comment DOM and captured device structure; native Android Edge translation requires device verification]
- https://archive.is/75aY9 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]
- https://lcamtuf.coredump.cx/prep/index-old.shtml [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (tiny text alone does not always trigger)
- https://daringfireball.net/2026/03/your_frustration_is_the_product [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (spacing tested in DOM mocks)
- https://steveblank.com/2026/04/09/nowhere-is-safe/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (line-height regression via DOM mocks)
- https://paulbourke.net/geometry/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (URL auto-enable)


# Fullscreen Game View
- https://www.anthropic.com/claude-fable-and-mythos-5-2 [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (synthetic GIF-preview to YouTube iframe insertion for three players, iframe src changes, repeated swaps, individual fullscreen buttons, dimension relay, orientation and exit restoration are automated; actual Anthropic player DOM and Android Edge behavior need manual verification)
Section note: automated tests inject the userscript into a representative ARC Prize game DOM and mock the browser fullscreen API fallback. Transient-control regression tests also cover pinch-zoom position stability, inverse scaling, and collision avoidance with the separate `≡` menu. Actual mobile pinch gestures require manual validation.
- [Local fullscreen test canvas](tests/ControlButtons/index.html#test-game) [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (headless Chromium verifies compact translucent entry styling, hidden expanded controls, and pre-entry page scroll restoration after Escape/Back even with smooth scrolling enabled; native fullscreen events and dragging use explicit runtime mocks, with manual browser steps in CurrentUpdates.md)
- https://arcprize.org/tasks/ls20 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED] (mobile width and D-pad repairs, fullscreen state events, Escape/Back exit, scroll/focus restoration, delayed layout resets, and rapid re-entry use explicit runtime mocks; mouse/touch dragging uses mock rectangles; visual layout still requires manual device validation)

# Better Discord
Section note: automated DOM tests cover composer cleanup, default-off Android Edge layout preservation, opt-in experimental viewport repair, diagnostic open/close restoration, and Windows Edge exclusion. Actual viewport values and blank-gap causes still require live Android Edge screenshots and settled (1.5–2.5 second) JSON samples. No chat contents, cookies, tokens, or complete URLs are logged.
- https://discord.com/channels/1475861167476965439/1475861168412164149 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED_WITH_MOCKS]
- https://discord.com/channels/1475861167476965439/1475861168412164149?bddebug=1 [CONTENT_CLASS: VALID_NON_ARTICLE_OR_LISTING] [TEST_STATUS: AUTOMATED_WITH_MOCKS_AND_LIVE_ANDROID_REQUIRED]

# Force Dark Mode

- https://echo.ls/ [TEST_STATUS: AUTOMATED — mobile URL activation, desktop non-activation and manual toggle; paired Android Edge diagnostics confirm the existing force-dark style works]
- https://www.smithsonianmag.com/ [TEST_STATUS: AUTOMATED — mobile URL activation and desktop non-activation; report footer CSS regression checks; browser replay available, real Android Edge verification pending]
Section note: automated tests inject the script, mock `GM_info`, and cover the shared menu toggle.
- https://www.lesswrong.com/rationality [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED]

# Shared Floating Menu
Section note: local DOM tests run the four main userscripts together, exercise the Wayback fallback, and cover stable order, missing actions, per-host drag persistence, site disablement, and the forbidden domain.
- https://www.404media.co/anyone-can-push-updates-to-the-doge-gov-website-2/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED] (Archive Today floating action routes to its submit URL)

# Medium Auto Reload Once
- https://karpathy.medium.com/yes-you-should-understand-backprop-e2f06eab496b [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (anti-bot sample; Medium detection and reload-once/session logic only)
- https://medium.com/m/global-identity-2?redirectUrl=https%3A%2F%2Fuxdesign.cc%2Ffear-of-missing-out-on-ai-is-overshadowing-the-fear-of-losing-our-humanity-d628aacfb950 [CONTENT_CLASS: INVALID_ANTI_BOT] [TEST_STATUS: LIMITED] (global-identity reload skip logic only)
  - Expect a single reload even if Medium rewrites the redirectUrl query parameters on subsequent visits.

# Twenty Ten WordPress mobile readability — 2026-11-21

- https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: FAILED_AND_REVERTED] (2026-11-20 early viewport auto-reflow produced giant fonts, narrow/overlapping columns and repeated reloads in native Android Edge; do not re-enable until a visually validated non-looping approach exists. Only the previous manual ↔ mode remains.)

# Floating menu physical sizing (without article reflow) — 2026-11-21
- https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/ [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: LIMITED] (previous auto-reflow remains reverted; shared `≡` and expanded menu alone are inverse-scaled to the normal touch size at the verified Android Edge 0.508 fit; mocked sizing, viewport safety, no layout mutations and no reloads are tested; actual Android Edge still needs visual validation)
- https://www.openssh.org/releasenotes.html [CONTENT_CLASS: VALID_ARTICLE_CONTENT] [TEST_STATUS: AUTOMATED_WITH_MOCKS] (legacy initial 0.4 fit, pinch, scrolling and physical menu scaling, no article changes)


- [Scott Aaronson legacy WordPress article](https://scottaaronson.blog/?p=10379) — Force Mobile View and Force Dark Mode. **Coverage:** captured real DOM/CSS; Android Edge manual regression pending.


### Scroll-direction edge controls

- [YouTube mobile](https://m.youtube.com/): fixed speed overlay follows vertical page scroll, not fullscreen playback. Android Edge manual test pending.
- [Hacker News discussion](https://news.ycombinator.com/item?id=50663595): closed menu/report slide out and return after a short reversal, while in-article translation controls remain. Direction and visual-viewport panning after pinch are covered by DOM tests; Android Edge manual verification remains pending.

## HN native translation stall regression

- [260-comment HN thread](https://news.ycombinator.com/item?id=50805617) — captured diagnostic: 117.12s long task; synthetic DOM regression tests cover reduced scans and report recovery. Native Android Edge timing requires manual validation.

### Temporary script isolation (Web Diagnostics)

- [Hacker News comments](https://news.ycombinator.com/item?id=50797973) — disable individual scripts or all, apply and reload, restore a bundle module, and verify a fresh tab stays enabled.
- [BetaCat](https://hackernews.betacat.io/) — disable/re-enable the separate Blog Bookmarks userscript.
- Automated: registry gate checks every installable body, exact URL/tab behavior, protected diagnostics, and staged panel/bundle restoration in the Node DOM harness. Actual Tampermonkey/Android Edge integration requires device verification.
