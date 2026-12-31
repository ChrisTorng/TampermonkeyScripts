## 2026-12-31 — Faster publisher navigation and late reader paragraphs

- [All in One 2026-12-31_1.0.86](src/SharedMenuAllInOne.user.js), or [Translate Preformatted Text 2026-12-31_1.5.77](src/TranslatePreformattedText.user.js) and [InternetArchive 2026-12-31_1.5.31](src/InternetArchive.user.js): preserve translated slots when new article paragraphs arrive; redirect 150 ms after DOM readiness, or sooner if load completes, retaining Back history.
- Also update [Archive Today 2026-12-31_1.2.18](src/ArchiveToday.user.js) for the same faster automatic navigation. [NYTimes original](https://www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html): navigate and Back.
- Reload [Economist on Unwall](https://unwall.app/www.economist.com/business/2026/12/29/surging-electricity-investment-is-transforming-life-in-the-global-south) and [Washington Post](https://www.washingtonpost.com/nation/2026/12/30/california-is-giving-customers-right-speak-human/). Playwright replays live-observed paragraph lengths and navigation using neutral local responses; Android Edge native translation remains unverified.

## 2026-12-31 — Unwall frame reset and publisher navigation

- [All in One 2026-12-31_1.0.84](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-12-31_1.5.76](src/TranslatePreformattedText.user.js): replay translated text after a matching frame reset; fix the undefined inline-tag check.
- [Archive Today 2026-12-31_1.2.17](src/ArchiveToday.user.js): handle URL normalization and slow loads. [Original article](https://www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html) → [Unwall](https://unwall.app/www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html); Back returns to the original. Playwright replays the reported state with neutral DOM; native Android Edge remains unverified.

## 2026-12-31 — Unwall mobile translation mirror

- [All in One 2026-12-31_1.0.82](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-12-31_1.5.74](src/TranslatePreformattedText.user.js): fit short article text within the mobile translation viewport and preserve mappings when native translation clones slots; keep the original frame intact.
- Also update [Archive Today 2026-12-28_1.2.15](src/ArchiveToday.user.js) if still on 1.2.14. Reload [the original NYTimes article](https://www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html): Unwall is preferred, Back restores the original. [Unwall test page](https://unwall.app/www.nytimes.com/interactive/2026/12/09/world/titanic-sinking-news-coverage-1912.html): verify translation through the last paragraph in Android Edge.

## 2026-12-30 — Unwall manual reader for directory-only sites

- [All in One 2026-12-30_1.0.81](src/SharedMenuAllInOne.user.js) or [All Go Internet Archive 2026-12-30_1.3.32](src/AllGoInternetArchive.user.js): keep automatic redirects limited to existing publisher scripts. A cyan border on the shared → indicates Unwall is the next manual destination.
- Reload [Tom's Hardware](https://www.tomshardware.com/pc-components): stay on the original; click the framed arrow to try Unwall. Existing publisher routes (for example [The Atlantic](https://www.theatlantic.com/magazine/archive/2025/02/american-loneliness-personality-politics/681091/)) remain automatic.

## 2026-12-29 — Generic dark mode fix

- [All in One 2026-12-29_1.0.80](src/SharedMenuAllInOne.user.js) or [Force Dark Mode 2026-12-29_2.0.32](src/ForceDarkMode.user.js): remove page-canvas background images only while the moon is enabled; defer early auto-enable until the DOM exists.
- Reload [Lucas Sifoni](https://lucassifoni.info/blog/building-a-typographic-tester-station-with-elixir/) and toggle the moon: the white texture disappears and returns when disabled. Reload [Echo](https://echo.ls/): auto-enabled dark background on mobile. Verified with mobile Chromium; Android Edge device confirmation remains outstanding.

## 2026-12-28 — Echo mobile dark mode

- [All in One 2026-12-28_1.0.79](src/SharedMenuAllInOne.user.js) or [Force Dark Mode 2026-12-28_2.0.31](src/ForceDarkMode.user.js): enable the moon by default on mobile [Echo](https://echo.ls/); reload to verify, desktop appearance is unchanged.

## 2026-12-28 — X post readers

- [RedirectUrls 2026-12-28_1.6.7](src/RedirectUrls.user.js) opens [X posts](https://x.com/TheEllenShow/status/440322224407314432) in [Lightbrd](https://lightbrd.com/TheEllenShow/status/440322224407314432). Use the shared → for [TwStalker](https://twstalker.com/TheEllenShow/status/440322224407314432), then the original post.

## 2026-12-28 — Keep Unwall translation aligned while scrolling

- [All in One 2026-12-28_1.0.76](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-12-28_1.5.73](src/TranslatePreformattedText.user.js) follows visible paragraphs across images and translation reflow.
- Reload [Unwall](https://unwall.app/www.economist.com/interactive/1843/2026/09/18/cocaine-trafficking-sierra-leone) and scroll past the middle, then back. Android Edge translation coverage still needs device verification.

## 2026-12-28 — Unwall original layout

- [All in One 2026-12-28_1.0.75](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-12-28_1.5.72](src/TranslatePreformattedText.user.js) preserves the original frame and reflects Chinese translations into its text nodes.
- Disable [Unwall Translation Reader 2026-12-28_1.0.1](src/UnwallTranslation.user.js) (retired). [Web Diagnostics 2026-12-28_1.2.40](src/WebDiagnostics.user.js) identifies mirror mode.
- Reload [Unwall](https://unwall.app/www.economist.com/interactive/1843/2026/09/18/cocaine-trafficking-sierra-leone) — check images, headline, translated paragraphs and Show original. No extra toggle. Native Android Edge verification pending.

## 2026-12-28 — Unwall translation experiment

- [Unwall Translation Reader 2026-12-28_1.0.0](src/UnwallTranslation.user.js) adds a reversible top-level text view. [Web Diagnostics 2026-12-28_1.2.39](src/WebDiagnostics.user.js) includes original frame and reader language counts in full reports.
- [Test article](https://unwall.app/www.economist.com/interactive/1843/2026/09/18/cocaine-trafficking-sierra-leone) — check automatic translation, toggle the original layout, then report. Native Android Edge verification pending.

## 2026-12-27 — Smithsonian mobile dark mode and report footer

- [All in One 2026-12-27_1.0.74](src/SharedMenuAllInOne.user.js) / [Force Dark Mode 2026-12-27_2.0.30](src/ForceDarkMode.user.js) (standalone alternative): auto-enable the moon on mobile Smithsonian Magazine, without changing desktop Dark Reader behavior.
- [Web Diagnostics 2026-12-27_1.2.38](src/WebDiagnostics.user.js): isolate button widths from page CSS and reserve three equal-height footer actions inside the panel, including narrow mobile viewports.
- [YouTube Tools 2026-12-27_1.8.11](src/YouTubeTools.user.js): synchronize version registration after the previous embed fix (no behavior change).
- Reload [Smithsonian Magazine](https://www.smithsonianmag.com/); mobile moon should be active, desktop unchanged, and all three report actions visible.

## 2026-12-26 — Leave embedded YouTube frames untouched outside Android

- [YouTube Tools 2026-12-26_1.8.10](src/YouTubeTools.user.js) — embedded orientation handling now initializes only on Android; other platforms receive no style tag, observer or listener mutation inside embed frames, and style insertion falls back to `<html>` or DOMContentLoaded when Tampermonkey injects before `<head>` exists. Fixes the black inline embed reported on [UNI Music teacher page](https://unispace-art.com.tw/teachers/piano-william/), whose Breeze lazy-load YouTube iframes loaded while the script mutated the frame.
- Test: [UNI Music teacher page](https://unispace-art.com.tw/teachers/piano-william/) — with YouTube Tools enabled both lazy embeds must show thumbnail/player inline as in baseline; Android Edge landscape rotation unchanged. `node --test scripts/test-youtube-embed-gate.js` covers the gating; a live headless Chromium run shows the injected frames no longer throw at document_start.

## 2026-12-25 — Keep independent image text regions apart

- [All in One 2026-12-25_1.0.73](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-25_1.0.32](src/ImageTextOCR.user.js) — detect local gutters below full-width headings and preserve separate text regions as separate translatable paragraphs.
- Test: [Astral Codex Ten article](https://www.astralcodexten.com/p/the-hard-problem-of-consciousness) — reload and recognize the first survey image; its two endpoint labels must not interleave. Verified actual OCR in Playwright; native Edge translation and page responsiveness remain separate issues.

## 2026-12-25 — Reuse image OCR while reading

- [All in One 2026-12-25_1.0.72](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-25_1.0.31](src/ImageTextOCR.user.js) — keep an explicitly initialized OCR worker warm for 60 seconds in a visible tab and release idle workers when hidden. Ordinary article visits still do not start OCR.
- Test: [Astral Codex Ten article](https://www.astralcodexten.com/p/the-hard-problem-of-consciousness) — recognize the first figure, wait 18 seconds, recognize the second; it should reuse the engine. First-use model initialization and native image translation availability are unchanged.

## 2026-12-25 — Profiled large-article performance and responsive figures

- [All in One 2026-12-25_1.0.71](src/SharedMenuAllInOne.user.js) / [Translate Preformatted Text 2026-12-25_1.5.71](src/TranslatePreformattedText.user.js) — keep Astro router marker lookup in HEAD, not the full document on every DOM insertion.
- [Image Text OCR 2026-12-25_1.0.30](src/ImageTextOCR.user.js) — accept decoded responsive article figures sized sufficiently on screen despite density-corrected natural dimensions.
- Test: [Astral Codex Ten article](https://www.astralcodexten.com/p/the-hard-problem-of-consciousness) — reload, wait for comments and scroll; check the four chart controls and responsiveness. Android Edge performance remains to be verified; the Medium script is unchanged.

## 2026-12-25 — Image controls, direct OCR and compact reports

- [All in One 2026-12-25_1.0.70](src/SharedMenuAllInOne.user.js): keep Select Images next to Image OCR. Update the bundle only, or update all six standalone menu scripts together: [All Go InternetArchive 2026-12-25_1.3.30](src/AllGoInternetArchive.user.js), [InternetArchive 2026-12-25_1.5.28](src/InternetArchive.user.js), [Force Mobile View 2026-12-25_2.1.39](src/ForceMobileView.user.js), [Force Dark Mode 2026-12-25_2.0.29](src/ForceDarkMode.user.js), [Translate Preformatted Text 2026-12-25_1.5.70](src/TranslatePreformattedText.user.js), [Image Text OCR 2026-12-25_1.0.29](src/ImageTextOCR.user.js).
- Prioritize article figures, keep controls ready through modal accessibility changes, and avoid rescanning on text-only mutations. Opening a standalone image starts local OCR from existing pixels; use the browser Translator API only with an already available model. Strengthen the result outline.
- [Web Diagnostics 2026-12-25_1.2.37](src/WebDiagnostics.user.js): compact two-column options and reset the sent button after three seconds without losing the report ID.
- Test: [Astral Codex Ten article](https://www.astralcodexten.com/p/the-hard-problem-of-consciousness) — reload, check chart controls, menu order and report layout. [Standalone image](https://substackcdn.com/image/fetch/$s_!pRjD!,f_auto,q_auto:good,fl_progressive:steep/https%3A%2F%2Fsubstack-post-media.s3.amazonaws.com%2Fpublic%2Fimages%2F258d4f06-d86d-408b-980d-c3ab0de97b7c_787x348.png) — recognition starts automatically; browser page translation still depends on Edge.

## 2026-12-25 — Native image reading and replaced image controls

- [All in One 2026-12-25_1.0.68](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-25_1.0.27](src/ImageTextOCR.user.js): restore OCR controls removed by article rerenders; declare the English OCR source language and size direct-image results for the initial mobile viewport.
- Test: [Astral Codex Ten article](https://www.astralcodexten.com/p/the-hard-problem-of-consciousness) — reload, scroll to the charts, and click **譯**. Open an image directly and check readable OCR text and native translation availability.

## 2026-12-24 — Image corners and modal reporting

- [All in One 2026-12-24_1.0.67](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-24_1.0.26](src/ImageTextOCR.user.js): CSS-anchored image controls do not occupy grid cells; decorative labelled thumbnails skip passive pixel reads, and Select Images still exposes all manual controls.
- [Web Diagnostics 2026-12-24_1.2.36](src/WebDiagnostics.user.js): recover covered report buttons using one hit test per existing four-second maintenance tick; drag to temporarily move the button. The Tampermonkey menu opens the report panel over a native modal without closing the website dialog.
- Test: [Random Earth](https://random.earth/aircraft-graveyard/0224has/blytheville) — reload, open the category gallery, confirm two columns, then open the report from the Tampermonkey menu while the gallery remains open.

## 2026-12-21 — Recover missed image text

- [All in One 2026-12-21_1.0.65](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-21_1.0.25](src/ImageTextOCR.user.js): after an individual **譯** request, check likely missed lines in at most two regions using local workers. The original image and passive behavior are unchanged.
- Test: [low-contrast document fixture](tests/ImageTextOCR/LowContrast.html) — click the individual OCR button; the rehearsal notes under the main heading should appear in the result.

## 2026-12-21 — Direct image translation button

- [All in One 2026-12-21_1.0.64](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-21_1.0.24](src/ImageTextOCR.user.js): move the individual button below the right edge of native images and make the original OCR text available to the explicit Blog Bookmarks send action. OCR still starts only on request.
- Test: [Lemmy direct JPEG](https://lemmy.ml/pictrs/image/62b066e7-d3b4-43c0-b8a2-b4b4f6d5fe2f.jpeg) — reload after updating; the translation button sits just below the image.

## 2026-12-18 — Long changelog inline code

- [Translate Preformatted Text 2026-12-18_1.5.69](src/TranslatePreformattedText.user.js) / [All in One 2026-12-18_1.0.62](src/SharedMenuAllInOne.user.js): batch live CSS reads before replacing inline code, avoiding per-code layout invalidation while preserving code text and styling.
- Test: [OpenCode v2.6.0](https://opencode.ai/changelog/v2.6.0) — reload; the 221 inline codes should remain protected, with less layout work. Runtime DOM test covers the count and read/write order; native Edge translation is not verified.

## 2026-12-18 — Embedded translation diagnostics

- [Web Diagnostics 2026-12-18_1.2.34](src/WebDiagnostics.user.js): retain ordered translation counts for readable same-origin URL iframes even if the child userscript does not respond; no additional raw frame content or new permissions. This is a diagnostic fix, not a translation fix.
- [Web Diagnostics 2026-12-18_1.2.33](src/WebDiagnostics.user.js): include bounded, text-count-only translation summaries for accessible `srcdoc` frames in explicitly submitted reports; no passive capture or new permissions.
- Test: [Wolfram notebook](https://community.wolfram.com/t/2027-is-prime-year/28811) — reload after updating; report partial translation and inspect frame language and ordered Han/Latin segment counts. This is a diagnostic fix, not a native translation fix.

## 2026-12-16 — Temporary page script isolation

Update all installed participating scripts together (Tampermonkey → Check for userscript updates; do not enable duplicate standalone bundle components). Open Web Diagnostics → 腳本除錯設定, uncheck scripts or disable all, then apply and reload. Diagnostics remains enabled; all settings are local to this tab and exact page. Old scripts, cross-origin frames and @require cannot be gated.

- [All Go InternetArchive Redirect 2026-12-16_1.3.29](src/AllGoInternetArchive.user.js)
- [ArchiveToday Redirect 2026-12-16_1.2.13](src/ArchiveToday.user.js)
- [Articles External Links New Tab 2026-12-16_2.1.10](src/ArticlesExternalNewTab.user.js)
- [Auto Open New Articles 2026-12-16_1.9.8](src/AutoOpenNewArticles.user.js)
- [Better Discord 2026-12-16_1.0.13](src/BetterDiscord.user.js)
- [Coding Diff Optimizer 2026-12-16_1.0.9](src/CodingOptimizer.user.js)
- [Fix Floating Elements 2026-12-16_1.0.5](src/FixFloating.user.js)
- [Force Dark Mode 2026-12-16_2.0.28](src/ForceDarkMode.user.js)
- [Force Mobile View 2026-12-16_2.1.38](src/ForceMobileView.user.js)
- [Fullscreen Game View 2026-12-16_1.3.9](src/FullscreenGameView.user.js)
- [Google Translate Page Toggle 2026-12-16_1.0.8](src/GoogleTranslate.user.js)
- [Hacker News Comments 2026-12-16_1.5.7](src/HackerNewsComments.user.js)
- [Hide Banner script 2026-12-16_1.5.8](src/HideBanner.user.js)
- [Image Text OCR 2026-12-16_1.0.22](src/ImageTextOCR.user.js)
- [InternetArchive Redirect 2026-12-16_1.5.27](src/InternetArchive.user.js)
- [Medium Auto Reload Once 2026-12-16_3.2.4](src/Medium.user.js)
- [Native Keyboard Viewport 2026-12-16_1.0.2](src/NativeKeyboardViewport.user.js)
- [Reddit Hide App Popup 2026-12-16_1.0.2](src/RedditHideAppPopup.user.js)
- [RedirectUrls 2026-12-16_1.6.5](src/RedirectUrls.user.js)
- [Responsive Scroll Position Indicator 2026-12-16_1.4.9](src/ResponsiveScrollIndicator.user.js)
- [Shared Floating Menu — All in One 2026-12-16_1.0.61](src/SharedMenuAllInOne.user.js)
- [The Neuron Daily script 2026-12-16_1.0.3](src/TheNeuronDaily.user.js)
- [Translate Preformatted Text 2026-12-16_1.5.68](src/TranslatePreformattedText.user.js)
- [Translation Crash Guard 2026-12-16_1.0.2](src/TranslationCrashGuard.user.js)
- [Web Diagnostics 2026-12-16_1.2.32](src/WebDiagnostics.user.js)
- [YouTube Tools 2026-12-16_1.8.9](src/YouTubeTools.user.js)
- [Blog Bookmarks 0.5.61](https://raw.githubusercontent.com/ChrisTorng/blog-bookmarks/main/tampermonkey/BlogBookmarks.user.js) (companion repo).

Test: [Hacker News comments](https://news.ycombinator.com/item?id=50797973) — disable menu/comment scripts, reload, restore individually; [BetaCat](https://hackernews.betacat.io/) — disable Blog Bookmarks, reload, then restore. Open a new tab to confirm isolation.

## 2026-12-13 — Automatic image controls and restricted-site OCR recovery

## 2026-12-13 — Image OCR buttons on clickable cards
- [All in One 2026-12-13_1.0.60](src/SharedMenuAllInOne.user.js) (or [Image Text OCR 2026-12-13_1.0.21](src/ImageTextOCR.user.js)): restore pointer events on individual OCR controls and result panels when the surrounding card disables them. Preserve normal post links and full-height OCR results.
- Reload [Nitter thread](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658); click the individual image button and verify no post navigation. Full-page OCR should still work.


## 2026-12-13 — Full image OCR text outside clipped galleries
- [All in One 2026-12-13_1.0.59](src/SharedMenuAllInOne.user.js) (or [Image Text OCR 2026-12-13_1.0.20](src/ImageTextOCR.user.js)): port the previously unmerged clipping fix to the current OCR discovery and helper implementation. Keep image dimensions and normal scroll containers unchanged.
- Reload [Nitter image thread](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658), translate the image and scroll to its final answer. Chromium fixture reproduces the captured CSS limits.


- [All in One 2026-12-13_1.0.58](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-13_1.0.19](src/ImageTextOCR.user.js): restore automatic individual controls, including already-decoded late insertions, with viewport-based local-only screening (24 images per document). Keep the GM model cache removed. When a worker fails, **另開本機辨識** opens a separate [OCR helper](ImageOCR.html), transfers the selected image through a one-use browser message, and returns recognized text. No image upload or permanent storage.
- Reload [Nitter](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658). The reported 1.0.44 worker import error is distinct from the resolved CPU hang. The helper respects the original site's CSP; actual deployment and browser communication require verification.

## 2026-12-13 — Restore pinned OCR dependency after duplicate-script diagnosis

- [All in One 2026-12-13_1.0.56](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-13_1.0.16](src/ImageTextOCR.user.js): restore the pinned Tesseract @require rather than a page script tag that may be blocked by CSP. Image discovery and the recognition worker remain strictly opt-in. The user's 1.0.52 and 1.0.55 both recovered after removing standalone Translate Preformatted Text. Disable all six standalone bundle components.
- Verify actual image recognition separately from successful startup; test local text-image fixtures and [Nitter](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658). The exact duplicate-script failure was not reproduced in Chromium.

## 2026-12-13 — On-demand OCR library (test 1.0.55)

- [All in One 2026-12-13_1.0.55](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-13_1.0.15](src/ImageTextOCR.user.js): no eager Tesseract @require; load the existing pinned browser library only on actual recognition. A DOM build marker independently verifies the running version in full diagnostic reports.
- The 1.0.52/53 reports did not confirm the running bundle version. Test fresh tabs, then 選圖 and individual recognition. Strict site CSP can block dynamic script loading; report the failure instead of bypassing site policy. Main remains 1.0.49.

## 2026-12-13 — Strict opt-in image OCR (test 1.0.51)

- [All in One 2026-12-13_1.0.51](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-13_1.0.14](src/ImageTextOCR.user.js): Edge Dev still saturates CPU with 1.0.50, whereas 1.0.49 works. Remove OCR's passive image scans, MutationObserver, IntersectionObserver, automatic pixel classification and startup scan timers entirely. Register menu actions only; **選圖** reveals per-image buttons, **圖譯** recognizes all eligible images. Explicit scanning is batched (6 images per task). Late image load handling is installed only after activation and gated to the active session.
- Keep the existing Tesseract @require for this controlled test. If CPU still saturates before any OCR action, the remaining startup dependency/registration paths must be isolated. Main stays on the verified OCR-free 1.0.49 until device verification. Web Diagnostics 1.2.31 is unchanged.

## 2026-12-13 — Reintegrate image OCR with bounded background work (test)

- [All in One 2026-12-13_1.0.50](src/SharedMenuAllInOne.user.js) restores [Image Text OCR 2026-12-13_1.0.13](src/ImageTextOCR.user.js). Start after DOM ready, dispatch OCR only in top-level pages, coalesce mutation bursts, discover 32 images per task, prepare 6 per task, screen at most 24 images per document (one per 80 ms; 480-pixel maximum edge), and limit passive reinsertion. Unclassified images remain manually translatable.
- Keep the pinned Tesseract dependency and explicit OCR worker startup; no model bytes in GM storage. Actual Edge Dev regression testing is still required. If the browser hangs again, disable the bundle and reinstall 1.0.49 from commit 41d2124c6231c28fd4bccf287f0ed277b0dc9eb4. Web Diagnostics 1.2.31 is unchanged.

## 2026-12-13 — Prevent viewport reconstruction from freezing reports

- [Web Diagnostics 2026-12-13_1.2.31](src/WebDiagnostics.user.js): remove html2canvas and reconstruct a bounded schematic viewport preview from the existing layout snapshot, on a detached canvas (maximum 180 boxes, 1200-pixel longest edge). No DOM clone, iframe insertion, external assets, or rendering of the live page is performed by the preview renderer. The full DOM/CSS report still uses its normal sanitized collector. Native screenshot attachment remains available; the automatic preview is approximate, not pixel-exact.
- Edge Dev reports confirmed that lightweight and full DOM/CSS submissions succeed with reconstruction off, but the old reconstruction hangs. Retest with the checkbox enabled on the GitHub Actions page.

## 2026-12-13 — Lightweight recovery reports

- [Web Diagnostics 2026-12-13_1.2.30](src/WebDiagnostics.user.js): choose 輕量回報 if normal submission freezes. This sends only the URL without query string, browser/version metadata, cached script-version evidence, existing events and long-task timings; no DOM/CSS/layout/screenshot/iframe collection. Full reporting and its default screenshot remain unchanged. Real Edge Dev verification is pending.

## 2026-12-13 — Edge Dev recovery: isolate image OCR from the core menu

- [All in One 2026-12-13_1.0.49](src/SharedMenuAllInOne.user.js) temporarily excludes Image Text OCR, retaining the other five tools and Cloudflare challenge guard. Diagnostic A (library removed) still hung, B/C (OCR module removed) allowed pages to load; reporting remains a separate unresolved symptom. Keep standalone OCR disabled on affected browsers until validated.
- [Image Text OCR](src/ImageTextOCR.user.js) remains available independently for browsers where it works. The core no longer injects its library, scans, or pixel classifier.

## 2026-12-13 — Urgent: remove OCR model from all-page script storage

- [All in One 2026-12-13_1.0.45](src/SharedMenuAllInOne.user.js) / [Image Text OCR 2026-12-13_1.0.12](src/ImageTextOCR.user.js): no longer store multi-megabyte OCR weights in Tampermonkey GM storage; use Tesseract's site-local IndexedDB cache. Automatically remove only the legacy model key. Other OCR functionality and settings are retained.
- If Edge Dev cannot open pages before the script can run, disable the bundle, remove `tm-ocr-model-eng-best-int-1.0.0-gzip-v1` from that script's Storage tab (if present), update, re-enable, and reload. This is a targeted fix for a plausible startup regression, not yet a verified native Edge fix.

## Fix report controls after automatic desktop-page refit — 2026-12-13

## 2026-12-13 — Local image OCR fallback
- [All in One 2026-12-13_1.0.44](src/SharedMenuAllInOne.user.js) (or [Image Text OCR 2026-12-13_1.0.11](src/ImageTextOCR.user.js)): when an image cannot be read, choose a saved image or cropped screenshot; paste an image when the browser supports clipboard reading. Local OCR uses the selected file without requesting the original URL or uploading the image.
- Reload [Nitter image thread](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658); if acquisition fails, try the local image controls. Android Edge picker and clipboard require device verification.


## 2026-12-13 — Image OCR
- [All in One 2026-12-13_1.0.43](src/SharedMenuAllInOne.user.js) (or [Image Text OCR 2026-12-13_1.0.10](src/ImageTextOCR.user.js)): reuse readable images first, prefer browser cache for cross-origin images, then use bounded anonymous requests. Persist the pinned English model across sites within the installed script and identify failure stages.
- Reload [Nitter image thread](https://nitter.tiekoetter.is/echinaceous/status/2130878499208724658) and request image OCR. A first shared-model download may be necessary; Android Edge verification is pending.


- [Web Diagnostics 2026-12-13_1.2.29](src/WebDiagnostics.user.js): distinguish actual two-finger pinch from automatic viewport changes; keep the open panel inside the visible viewport, reserve its submit row, and record recovery geometry on explicit menu recovery.
- Reload [Die hard](https://conwaylife.com/wiki/Die_hard); check the lower-left button before and after translation and scrolling. Open the report via the Tampermonkey menu at normal and pinched zoom without needing to shrink the page. Native Android Edge needs device verification.

## Keep Shared Menu out of Cloudflare security checks — 2026-12-13

- [All in One 2026-12-13_1.0.42](src/SharedMenuAllInOne.user.js): exclude Cloudflare challenge hosts before injection, and skip the bundled modules and version check on full-page security challenges. Other scripts and ordinary pages remain enabled.
- Reload [Turnstile Troubleshooter](https://debug.challenges.cloudflare.com/) and [Die hard](https://conwaylife.com/wiki/Die_hard); confirm verification succeeds and the menu returns on the actual wiki page. Android Edge requires device verification.

## Improve Hacker News discussion contrast — 2026-12-13

- [All in One 2026-12-13_1.0.41](src/SharedMenuAllInOne.user.js) or [Force Mobile View 2026-12-13_2.1.37](src/ForceMobileView.user.js) (standalone only): increase HN discussion text contrast without changing body links or adding DOM scans; keep comment score shading.
- Reload [Cekura HN discussion](https://news.ycombinator.com/item?id=50840628) in Android Edge; check original and translated views. Native auto-dark color mapping requires device verification.

## Avoid redundant formula media and link discovery — 2026-12-13

- [Fullscreen Game View 2026-12-13_1.3.8](src/FullscreenGameView.user.js) and [All in One 2026-12-13_1.0.40](src/SharedMenuAllInOne.user.js): skip MathJax-renderer mutations in media, archive-link, OCR-image and iframe discovery; keep ordinary dynamic content detection. Standalone alternatives: [AllGoInternetArchive 2026-12-13_1.3.28](src/AllGoInternetArchive.user.js), [ImageTextOCR 2026-12-13_1.0.9](src/ImageTextOCR.user.js), [TranslatePreformattedText 2026-12-13_1.5.67](src/TranslatePreformattedText.user.js).
- Reload [VP vs VNP](https://www.daniellowengrub.com/blog/2026/11/29/vnp) and [a dynamic game](https://arcprize.org/tasks/ls20). Native Edge MathJax corruption and translation stalls may persist; verify responsiveness and fullscreen controls separately.

## Skip MathJax glyphs in scrollport discovery — 2026-12-13

- [Responsive Scroll Position Indicator 2026-12-13_1.4.8](src/ResponsiveScrollIndicator.user.js): prune rendered MathJax subtrees from full and incremental scrollport discovery, and ignore their internal mutations. Preserve page and ordinary nested scroll markers.
- Reload [VP vs VNP](https://www.daniellowengrub.com/blog/2026/11/29/vnp). Check page scrolling, translation responsiveness and report access; native translation correctness is not changed.

## Cross-site recent script versions — 2026-12-13

- [Web Diagnostics 2026-12-13_1.2.28](src/WebDiagnostics.user.js): remember observed script versions for 30 days locally (200 records maximum), no visited URLs, network calls or new timers. Plain semantic versions from external repos are accepted. Reload [Example Domain](https://example.org/) after visiting a site-specific script page and submit a report; recent observations remain distinct from current execution.

## Web Diagnostics and all script version registration — 2026-12-13

- [WebDiagnostics 2026-12-13_1.2.27](src/WebDiagnostics.user.js) · [SharedMenuAllInOne 2026-12-13_1.0.39](src/SharedMenuAllInOne.user.js): disable/remove the old Translation Diagnostics script, install Web Diagnostics, and pair again if necessary. Full reports include current-document and captured-frame script versions, standalone/bundle provenance, optional imported inventory, and default viewport reconstruction. No passive uploads.
- Six standalone alternatives (keep disabled when using All in One): [AllGoInternetArchive 2026-12-13_1.3.27](src/AllGoInternetArchive.user.js) · [InternetArchive 2026-12-13_1.5.26](src/InternetArchive.user.js) · [ForceMobileView 2026-12-13_2.1.36](src/ForceMobileView.user.js) · [ForceDarkMode 2026-12-13_2.0.27](src/ForceDarkMode.user.js) · [TranslatePreformattedText 2026-12-13_1.5.66](src/TranslatePreformattedText.user.js) · [ImageTextOCR 2026-12-13_1.0.8](src/ImageTextOCR.user.js).
- Independent scripts: [ArchiveToday 2026-12-13_1.2.12](src/ArchiveToday.user.js) · [ArticlesExternalNewTab 2026-12-13_2.1.9](src/ArticlesExternalNewTab.user.js) · [AutoOpenNewArticles 2026-12-13_1.9.7](src/AutoOpenNewArticles.user.js) · [BetterDiscord 2026-12-13_1.0.12](src/BetterDiscord.user.js) · [CodingOptimizer 2026-12-13_1.0.8](src/CodingOptimizer.user.js) · [FixFloating 2026-12-13_1.0.4](src/FixFloating.user.js) · [FullscreenGameView 2026-12-13_1.3.7](src/FullscreenGameView.user.js) · [GoogleTranslate 2026-12-13_1.0.7](src/GoogleTranslate.user.js) · [HackerNewsComments 2026-12-13_1.5.6](src/HackerNewsComments.user.js) · [HideBanner 2026-12-13_1.5.7](src/HideBanner.user.js) · [Medium 2026-12-13_3.2.3](src/Medium.user.js) · [NativeKeyboardViewport 2026-12-13_1.0.1](src/NativeKeyboardViewport.user.js) · [RedditHideAppPopup 2026-12-13_1.0.1](src/RedditHideAppPopup.user.js) · [RedirectUrls 2026-12-13_1.6.4](src/RedirectUrls.user.js) · [ResponsiveScrollIndicator 2026-12-13_1.4.7](src/ResponsiveScrollIndicator.user.js) · [TheNeuronDaily 2026-12-13_1.0.2](src/TheNeuronDaily.user.js) · [TranslationCrashGuard 2026-12-13_1.0.1](src/TranslationCrashGuard.user.js) · [YouTubeTools 2026-12-13_1.8.8](src/YouTubeTools.user.js).
- Update enabled scripts and reload [Example Domain](https://example.org/) or [Hacker News](https://news.ycombinator.com/). Open the report panel and check the observed count; submit a full report. Only registered scripts that entered execution on that document are visible.

## Avoid scanning MathJax glyph mutations — 2026-12-12

- [All in One 2026-12-12_1.0.38](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-12-12_1.5.65](src/TranslatePreformattedText.user.js) (standalone only): skip renderer-owned MathJax mutation records; do not rewrite formulas or change native translation.
- Reload [VP vs VNP](https://www.daniellowengrub.com/blog/2026/11/29/vnp): check responsiveness and reporting during translation. Native Edge formula rendering is still unverified.

## No passive cross-origin OCR requests — 2026-12-11

- [All in One 2026-12-11_1.0.37](src/SharedMenuAllInOne.user.js) or [Image Text OCR 2026-12-11_1.0.7](src/ImageTextOCR.user.js) (standalone only): passive screening never downloads images; unknown pixels retain the manual action. Cross-origin image GET requests require explicit OCR activation. Replace wildcard connect with specific known domains.
- Reload [Google Blog](https://blog.google/innovation-and-ai/models-and-research/gemini-models/nano-banana-3/) and scroll without invoking OCR: no OCR permission prompt should appear. Explicit OCR on other origins may still require a domain confirmation.

## Single-install image OCR and persistent page-wide mode — 2026-12-11

- [All in One 2026-12-10_1.0.36](src/SharedMenuAllInOne.user.js): includes Image Text OCR. Disable the old separately installed Image Text OCR to avoid duplicate controls. The worker starts on demand.
- [Image Text OCR 2026-12-11_1.0.6](src/ImageTextOCR.user.js) (standalone only): positive text-stroke screening, bounded anonymous image reads when pixels are inaccessible, full-page recognition including late-loaded images, and a complete outline around results.
- Reload [Beyond the theorem economy](https://davidbessis.substack.com/p/beyond-the-theorem-economy); inspect the cover, Slide 6, the tall citation image and late-loaded slides. Toggle 圖譯 twice and verify the entire result box collapses.

## Image OCR reading order and shared menu — 2026-12-11

- [Image Text OCR 2026-12-11_1.0.4](src/ImageTextOCR.user.js): join lines into paragraphs, restore slide columns, filter likely photos when pixels are readable, and use CSS in-flow image controls. The optional companion adds 圖譯 to ≡.
- [All in One 2026-12-10_1.0.34](src/SharedMenuAllInOne.user.js), or update all five individual menu scripts together: [AllGoInternetArchive 2026-12-11_1.3.26](src/AllGoInternetArchive.user.js), [InternetArchive 2026-12-11_1.5.25](src/InternetArchive.user.js), [ForceMobileView 2026-12-11_2.1.35](src/ForceMobileView.user.js), [ForceDarkMode 2026-12-11_2.0.26](src/ForceDarkMode.user.js), [TranslatePreformattedText 2026-12-11_1.5.64](src/TranslatePreformattedText.user.js). Formatted text uses 譯, with no infinity suffix.
- Reload [Beyond the theorem economy](https://davidbessis.substack.com/p/beyond-the-theorem-economy) and test slide 6, scrolling and menu actions. Pixel screening is conservative; cross-origin images may remain visible.

## Image OCR mobile controls — 2026-12-10

- [Image Text OCR 2026-12-10_1.0.2](src/ImageTextOCR.user.js): use 譯 and 圖譯∞; allow horizontally clipped images and show the control as soon as its lower edge enters the viewport.
- Reload [Beyond the theorem economy](https://davidbessis.substack.com/p/beyond-the-theorem-economy); scroll to a slide's lower edge and verify both controls. No model download is needed for positioning; actual Android OCR remains to be verified.

## On-demand image text OCR — 2026-12-10

- [Image Text OCR 2026-12-10_1.0.1](src/ImageTextOCR.user.js): separate E and E∞ controls, local English OCR, and expandable translatable text below unchanged images. No update to All in One is required.
- Reload [the math article](https://vitalik.eth.limo/general/2026/12/07/what_ai_math_is_like_a_look_into_the_sub-n-log-n_multiplication_algorithm.html); test one image first, then all loaded images. Android Edge native translation of dynamically added text needs device verification.

## Defer a persistent web issue — 2026-12-10

- [Web Diagnostics 2026-12-10_1.2.25](src/WebDiagnostics.user.js): 暫時放棄 uses the full diagnostic capture and marks the issue unresolved and deferred.
- Reload [a Hacker News thread](https://news.ycombinator.com/item?id=50805617); the footer offers 立即送出, 暫時放棄 and 回報成功.

## One-tap web verification — 2026-12-10

- [Web Diagnostics 2026-12-10_1.2.24](src/WebDiagnostics.user.js): the lower-right 回報成功 sends a metadata-only confirmation; reload reporting moves above the footer.
- Reload [a Hacker News thread](https://news.ycombinator.com/item?id=50805617); open the report panel to check both footer actions. Only send success after verifying the relevant fix.

## Hacker News native translation stalls — 2026-12-10

- [All in One 2026-12-10_1.0.33](src/SharedMenuAllInOne.user.js) or [ForceMobileView 2026-12-10_2.1.34](src/ForceMobileView.user.js) + [TranslatePreformattedText 2026-12-10_1.5.63](src/TranslatePreformattedText.user.js): minimal HN-specific CSS and no continuous translation subtree scans.
- [ResponsiveScrollIndicator 2026-12-10_1.4.6](src/ResponsiveScrollIndicator.user.js), [FullscreenGameView 2026-12-10_1.3.6](src/FullscreenGameView.user.js), [ArticlesExternalNewTab 2026-12-10_2.1.8](src/ArticlesExternalNewTab.user.js): limit HN scroll scanning to PRE blocks, skip media observer, and use generated link arrows.
- [Web Diagnostics 2026-12-10_1.2.22](src/WebDiagnostics.user.js): Tampermonkey menu command 網頁回報：顯示／恢復 opens the report panel without submitting.
- Disable the retired Math Translation Guard (not in main). Reload [260-comment thread](https://news.ycombinator.com/item?id=50805617) and [901-comment thread](https://news.ycombinator.com/item?id=50797973); actual Edge translation timing requires device verification.

## Large Hacker News discussions — 2026-12-10

- [ForceMobileView 2026-12-10_2.1.32](src/ForceMobileView.user.js) or [SharedMenuAllInOne 2026-12-10_1.0.31](src/SharedMenuAllInOne.user.js): HN discussion font sizing uses CSS instead of per-element layout reads and mutations.
- [Web Diagnostics 2026-12-10_1.2.21](src/WebDiagnostics.user.js): correct version metadata and record bounded anonymous long-task timings for explicitly submitted reports.
- Reload [the 901-comment HN thread](https://news.ycombinator.com/item?id=50797973); verify readability, responsive report controls and native translation. Native Edge translation remains device-dependent.

## Viewport-aligned root scroll marker — 2026-12-10

- [ResponsiveScrollIndicator 2026-12-10_1.4.5](src/ResponsiveScrollIndicator.user.js) removes the root track padding, mounts it outside body layout and coalesces overlapping scroll/mutation work.
- Reload [Hacker News](https://news.ycombinator.com/item?id=50797973): at the start, the root marker begins at the viewport top-right; nested scrollports retain their own positioning. Android Edge translation remains a separate unverified issue.

## GitHub Raw userscript installation retry — 2026-12-07

- [RedirectUrls 2026-12-07_1.6.3](https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/RedirectUrls.user.js) retries a fresh GitHub Raw `.user.js` navigation once, only when a valid userscript header remains visible as source. No Medium script or shared-menu update is needed.
- Reopen the [All in One installation URL](https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.user.js) in Android Edge. Native extension interception requires device verification; if the raw page cannot run userscripts, use the Dashboard URL import workaround.

## Bluesky post language detection — 2026-12-07

- [TranslatePreformattedText 2026-12-07_1.5.62](src/TranslatePreformattedText.user.js) or [SharedMenuAllInOne 2026-12-07_1.0.29](src/SharedMenuAllInOne.user.js) passes verified English AT Protocol post language to the browser before the localized interface loads.
- Reopen the [Bluesky post](https://bsky.app/profile/steverattner.bsky.social/post/3n3txzafd7s2j) and the [Mastodon post](https://grapheneos.social/@GrapheneOS/117645038299496084) to check Android Edge automatic translation.

## NYMag Archive.today redirect — 2026-12-06

- [ArchiveToday 2026-12-06_1.2.11](src/ArchiveToday.user.js) enables automatic navigation to Archive.today on NYMag.
- [AllGoInternetArchive 2026-12-06_1.3.25](src/AllGoInternetArchive.user.js) or [SharedMenuAllInOne 2026-12-06_1.0.26](src/SharedMenuAllInOne.user.js) updates the manual archive action and link icon.
- After updating, reopen the [NYMag article](https://nymag.com/intelligencer/article/substack-hamish-mckenzie-emily-sundberg-max-stein.html) and verify navigation to the Archive.today submission page.

## Prevent runaway mobile font sizing — 2026-12-03

- [ForceMobileView 2026-12-03_2.1.29](src/ForceMobileView.user.js) or [SharedMenuAllInOne 2026-12-03_1.0.24](src/SharedMenuAllInOne.user.js).
- Use bounded layout-viewport font sizes instead of content widths; neutralize root/body minimum widths in manual mode and avoid generic resize overrides in automatic mode.
- Reload [Advent of Code](https://adventofcode.com/2026/about), tap ↔, and verify text stabilizes instead of growing repeatedly. Toggle off to restore; Android Edge device verification required.

## Wikipedia sections and scroll-direction controls — 2026-12-02

- [SharedMenuAllInOne 2026-12-02_1.0.23](src/SharedMenuAllInOne.user.js), or update the five standalone menu scripts together.
- [AllGoInternetArchive 2026-12-02_1.3.24](src/AllGoInternetArchive.user.js) · [InternetArchive 2026-12-02_1.5.24](src/InternetArchive.user.js) · [ForceMobileView 2026-12-02_2.1.28](src/ForceMobileView.user.js) · [ForceDarkMode 2026-12-02_2.0.25](src/ForceDarkMode.user.js) · [TranslatePreformattedText 2026-12-02_1.5.60](src/TranslatePreformattedText.user.js)
- Update installed standalone edge controls as well: [Web Diagnostics 2026-12-02_1.2.20](src/WebDiagnostics.user.js) · [HackerNewsComments 2026-12-02_1.5.5](src/HackerNewsComments.user.js) · [YouTubeTools 2026-12-02_1.8.7](src/YouTubeTools.user.js).
- Reload [Wikipedia](https://en.wikipedia.org/wiki/Parque_Arqueol%C3%B3gico_do_Solst%C3%ADcio). Collapsed Minerva sections retain their text layout for translation while staying visually collapsed. Native Edge translation output requires device verification.
- On [Hacker News](https://news.ycombinator.com/item?id=50663595), scroll down to hide closed controls and slightly back toward the start to reveal them, including after pinch zoom.

## Translation-friendly Wikipedia collapse — 2026-12-02

- [TranslatePreformattedText 2026-12-02_1.5.58](src/TranslatePreformattedText.user.js) or [SharedMenuAllInOne 2026-12-02_1.0.21](src/SharedMenuAllInOne.user.js).
- Keep collapsed Wikipedia article text in zero-height clipped boxes rather than forcing sections open. Reload and test [Wikipedia](https://en.wikipedia.org/wiki/Parque_Arqueol%C3%B3gico_do_Solst%C3%ADcio): collapse, translate, expand; native Edge verification remains required.

## Preserve BetaCats article bookmark stars — 2026-12-01

- [AllGoInternetArchive 2026-12-01_1.3.23](src/AllGoInternetArchive.user.js)
- [InternetArchive 2026-12-01_1.5.23](src/InternetArchive.user.js)
- [ForceMobileView 2026-12-01_2.1.27](src/ForceMobileView.user.js)
- [ForceDarkMode 2026-12-01_2.0.24](src/ForceDarkMode.user.js)
- [TranslatePreformattedText 2026-12-01_1.5.57](src/TranslatePreformattedText.user.js)
- [SharedMenuAllInOne 2026-12-01_1.0.20](src/SharedMenuAllInOne.user.js)
- [Web Diagnostics 2026-12-01_1.2.19](src/WebDiagnostics.user.js)
- [HackerNewsComments 2026-12-01_1.5.4](src/HackerNewsComments.user.js)
- [YouTubeTools 2026-12-01_1.8.6](src/YouTubeTools.user.js)
- Exclude all BetaCats per-article bookmark stars from global scroll hiding, without changing their original docking logic. Other edge controls continue to hide and reveal. Update the bundle OR five standalone scripts, and the standalone edge-control scripts together.
- Test [BetaCats](https://hackernews.betacat.io/): stars retain their existing positions and visibility while the global edge controls slide away. Reload first.

## Scroll-direction floating controls — 2026-12-01

- [AllGoInternetArchive 2026-12-01_1.3.22](src/AllGoInternetArchive.user.js)
- [InternetArchive 2026-12-01_1.5.22](src/InternetArchive.user.js)
- [ForceMobileView 2026-12-01_2.1.26](src/ForceMobileView.user.js)
- [ForceDarkMode 2026-12-01_2.0.23](src/ForceDarkMode.user.js)
- [TranslatePreformattedText 2026-12-01_1.5.56](src/TranslatePreformattedText.user.js)
- [SharedMenuAllInOne 2026-12-01_1.0.19](src/SharedMenuAllInOne.user.js)
- [Web Diagnostics 2026-12-01_1.2.18](src/WebDiagnostics.user.js)
- [HackerNewsComments 2026-12-01_1.5.3](src/HackerNewsComments.user.js)
- [YouTubeTools 2026-12-01_1.8.5](src/YouTubeTools.user.js)
- Scroll down to slide closed edge controls away; scroll up to reveal them. Keep expanded panels, inline article controls, fullscreen playback, and pinch anchoring independent. Update the bundle OR the five standalone menu scripts together.
- Test [long Hacker News discussion](https://news.ycombinator.com/item?id=50663595), [BetaCats](https://hackernews.betacat.io/) and [YouTube](https://m.youtube.com/). Reload first. Android Edge native testing remains required.

## Layout-viewport report docking — 2026-12-01

- [Web Diagnostics 2026-12-01_1.2.16](src/WebDiagnostics.user.js): keep the report button and panel at the original layout viewport's lower-left edge during pinch zoom; do not chase the visual viewport or freeze document coordinates.
- Test [micjm article](https://micjm.com/blog/lowering-perplexity-without-scaling/): reload, pinch zoom, pan and scroll the document; the button may leave the visible area but must not remain attached to article text. Android Edge verification required.

## Quirks-mode translation controls — 2026-11-29

- [Translate Preformatted Text 2026-11-29_1.5.54](src/TranslatePreformattedText.user.js) or [All in One 2026-11-29_1.0.17](src/SharedMenuAllInOne.user.js): fix a BODY viewport-height/document-rectangle mismatch reproduced from the captured Hacker News layout; keep actual nested scrollport clipping.
- Test [Hacker News discussion](https://news.ycombinator.com/item?id=50663595): reload, scroll to the long preformatted prompt, verify the translation control is visible within the block. Native Edge verification required.

## Local diagnostic TXT export — 2026-11-29

- [Web Diagnostics 2026-11-29_1.2.15](src/WebDiagnostics.user.js): capture the same sanitized report locally, then tap the TXT save link; no pairing or upload required. Upload failures also offer the captured report as a file.
- Test [Hacker News discussion](https://news.ycombinator.com/item?id=50663595): reload, open the report panel, tap the local export and save the TXT file; attach it to ChatGPT. Native Android Edge download location still requires device verification.

## Keep report target and separate desktop columns — 2026-11-28

- [Web Diagnostics 2026-11-28_1.2.13](src/WebDiagnostics.user.js): submit at the same lower-left touch target within the panel; suppress Hacker News overlay while open.
- [All in One 2026-11-28_1.0.16](src/SharedMenuAllInOne.user.js), or [Force Mobile View 2026-11-28_2.1.24](src/ForceMobileView.user.js): side-by-side viewport-width columns, horizontally scrollable, reset absolute sidebar positioning; avoid generic font/spacing overrides for the captured theme.
- Test [Scott Aaronson blog](https://scottaaronson.blog/?p=10379): reload; scroll horizontally between article and sidebar; tap the report target twice without moving your finger.

## Legacy WordPress mobile readability and dark colors — 2026-11-28

- [Install All in One 2026-11-28_1.0.15](src/SharedMenuAllInOne.user.js), or update [Force Mobile View 2026-11-28_2.1.23](src/ForceMobileView.user.js) and [Force Dark Mode 2026-11-28_2.0.21](src/ForceDarkMode.user.js). Do not enable both distributions.
- Captured CSS confirms the fixed 760px layout, 200px header and repeated light JPEG. Use a bounded early mobile viewport for this verified site; remove the decorative page background in dark mode while preserving the header.
- **Test:** [Scott Aaronson article](https://scottaaronson.blog/?p=10379) — reload, check readable body, no overlapping header, dark background and manual toggles. Android Edge verification required.

## Rendered web diagnostics — 2026-11-28

- [Install Web Diagnostics 2026-11-28_1.2.12](src/WebDiagnostics.user.js).
- Public-text reports include readable CSSOM rules, computed element styles and visible viewport reconstruction, or an optionally attached native screenshot. Submit inside the panel, show capture/upload stages, skip expensive reconstruction on very large documents, and retain reports for one day. DOM reconstruction is not native screen capture; inaccessible styles and missing images are reported or may be absent.
- **Test:** [Scott Aaronson blog](https://scottaaronson.blog/?p=10379) — reload after updating, report the current page before and after toggling mobile/dark mode.

## Fullscreen page-layer isolation — 2026-11-27

- [Install Fullscreen Game View 2026-11-27_1.3.5](src/FullscreenGameView.user.js).
- A device report confirms the Nitter .is alias entered the generic CSS fallback; reuse the native-video/modal route for both aliases. Hide unrelated page branches in CSS fallback without changing their layout.
- **Test:** [Nitter video](https://nitter.tiekoetter.is/cocktailpeanut/status/2124539480925167982) — reload, enter fullscreen, verify only video and native controls, then Escape or Back; verify the original page is restored. Actual Edge device verification required.

## Shared menu right inset and focus isolation — 2026-11-27

- [Install All in One 2026-11-27_1.0.14](src/SharedMenuAllInOne.user.js), or update all five standalone scripts together: [AllGoInternetArchive 2026-11-27_1.3.20](src/AllGoInternetArchive.user.js), [InternetArchive 2026-11-27_1.5.20](src/InternetArchive.user.js), [ForceMobileView 2026-11-27_2.1.22](src/ForceMobileView.user.js), [ForceDarkMode 2026-11-27_2.0.20](src/ForceDarkMode.user.js), [TranslatePreformattedText 2026-11-27_1.5.53](src/TranslatePreformattedText.user.js). Do not enable both distributions.
- Reserve 7 apparent px at the default right edge only; preserve saved drag positions. Isolate the menu from site focus outlines and tap highlights; keyboard focus uses a subtle inset indicator.
- **Tests:** [OpenAI](https://openai.com/news/) — reload or reset the menu position; no yellow outline, scrollbar visible. [OpenSSH](https://www.openssh.org/releasenotes.html) — verify auto-fit and drag to the right edge.

## Iframe replay readiness: ignore decorative icons — 2026-11-27

- [Install Shared Floating Menu — All in One 2026-11-27_1.0.13](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-27_1.5.52](src/TranslatePreformattedText.user.js), not both.
- The actual report shows replay boot/load succeeded with 11,735 text characters, five controls and no reported errors, but the original contained 170 SVGs (167 tiny icons) versus 89 replay SVGs. Compare rendered substantive graphics instead of all SVG counts. Keep the static fallback and source-element return.
- Chromium regression reproduces the 170-to-89 count difference with two substantive charts; no further manual fixture testing is needed. Actual Artifact interaction remains unverified.

## Early language hints for dynamic English pages — 2026-11-27

- [Install All in One 2026-11-27_1.0.12](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-27_1.5.51](src/TranslatePreformattedText.user.js), not both.
- Device reports show no initial language, English at 2 seconds and Chinese only after manual translation. Declare's static English content is removed before dynamic rendering. Infer an early English hint from strongly English title and description only when root language is absent. Preserve explicit language and conflicting locale metadata; do not modify body content or translation opt-outs.
- **Test:** [Declare](https://davidtemkin.github.io/declarelang/) — reopen or reload without pressing Translate. Native Edge automatic translation remains to be verified.

## Compact iframe reader and return to original interaction — 2026-11-27

- [Install Shared Floating Menu — All in One 2026-11-27_1.0.11](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-27_1.5.50](src/TranslatePreformattedText.user.js), not both. New Tampermonkey tab/focus grants may require approval.
- Remove redundant URL row; title retains original link and requests source-tab focus. Outlined static charts and controls request scroll to the original element. Open a new source tab only when the tab registry cannot find the original; if tab status is unavailable, keep the current tab and offer the normal link.
- Actual report confirmed full HTML transfer. Replay removes explicitly marked host runtime and records boot, content metrics and error categories while preserving the opaque sandbox/CSP.
- **Test:** [Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — reload, open a fresh reader with 譯↗; test title return and click outlined chart. Android Edge focus and actual Artifact replay require verification.

## Iframe replay handoff reliability — 2026-11-27

- [Install Shared Floating Menu — All in One 2026-11-27_1.0.10](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-27_1.5.48](src/TranslatePreformattedText.user.js), not both.
- Retry delayed cross-frame storage synchronization; transfer compressed replay in 192 KiB chunks with an 8 MiB encoded limit instead of 3 MiB. Record version, capture stage, sizes, and handoff outcome in reader diagnostics without reporting source code.
- **Test:** [Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — reload source, use 譯↗ to create a fresh reader, verify interaction and report once if unavailable.

## Document-anchored report controls during pinch zoom — 2026-11-27

- [Install Web Diagnostics 2026-11-27_1.2.9](src/WebDiagnostics.user.js) — preserve report control and panel document coordinates and their original CSS scale during pinch zoom; restore normal docking at the original page scale.
- **Test:** [micjm](https://micjm.com/blog/lowering-perplexity-without-scaling/) — zoom around the report button to see it grow, then pan it naturally out of view. Android Edge device verification required.

## Report controls during pinch zoom — 2026-11-27

- [Install Web Diagnostics 2026-11-27_1.2.8](src/WebDiagnostics.user.js) — hide report button and panel during manual zoom; restore at the original scale without changing page layout or report state.
- **Test:** [micjm](https://micjm.com/) — reload, pinch zoom and pan; the report button should disappear until returning to the original scale. Android Edge device verification required.

## Independent iframe interactive replay — 2026-11-26

- [Install Shared Floating Menu — All in One 2026-11-26_1.0.9](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-26_1.5.47](src/TranslatePreformattedText.user.js), not both.
- Original live iframe first; if unavailable, try a locally compressed, self-contained HTML document in an opaque-origin sandbox, with no external resource requests allowed by its CSP. Retain the static translation snapshot if either replay or storage fails.
- **Test:** [Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — reload source, click 譯↗ to open a fresh reader; verify chart colors, interactions and the mode status. [Large replay fixture](https://christorng.idv.tw/TampermonkeyScripts/tests/IframeGraphicsLab/replay.html) — prior independent test passed on Android Edge.

## Native Android Edge keyboard viewport — 2026-11-26

- [Install Native Keyboard Viewport 2026-11-26_1.0.0](src/NativeKeyboardViewport.user.js). Enables Chromium `interactive-widget=resizes-content` on Discord channels and Clipboard Viewer, preserving other viewport directives. Other sites are opt-in via the Tampermonkey menu; the same menu disables the change and reloads. Only Android Edge, top-level documents, existing viewport tags. No CSS height or transform hacks.
- [Static reference fixture](tests/KeyboardViewportLab/resizes-content.html) was accepted on real Android Edge; dynamic userscript injection and production sites still need device validation.

## Cross-origin iframe diagnostics — 2026-11-26

- [Install Web Diagnostics 2026-11-26_1.2.7](src/WebDiagnostics.user.js) — explicit reports include accessible direct child iframe DOM, SVG geometry and computed paint, script/style inventory and capture status. Frame responses stay in short-lived private GM storage; no iframe UI or unsolicited uploads. Script bodies, inputs and URL queries remain excluded.
- **Test:** [Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — after reloading, a report should contain a frame capture or an explicit no-response reason. The production reader is unchanged.

## Live iframe reader and graphic snapshots — 2026-11-26

- [Install Shared Floating Menu — All in One 2026-11-26_1.0.8](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-26_1.5.45](src/TranslatePreformattedText.user.js), not both.
- Graphics and interactive frames load as the original remote iframe by default after origin-checked readiness. SVG and Canvas become in-place static image backups; blocked or unverified frames retain the translation snapshot. The reader can switch back to translated prose. No remote scripts execute in the viewer's own document.
- **Test:** [Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — reload the original page, open a new reader with 譯↗, check the mode and interact with the charts. Native Android Edge and actual Artifact embedding remain to be verified.

## Compact diagnostic reporting and mobile iframe reader — 2026-11-26

- [Install Web Diagnostics 2026-11-26_1.2.5](src/WebDiagnostics.user.js) — tap Report twice at the same location to submit; public text is checked by default, success closes the panel, failures stay visible.
- [Test Claude Artifact](https://claude.ai/artifact/CtQyX8qfYAF822bgHJHHE3) — open the standalone reader and reload it; mobile flex/grid snapshots use normal document flow. Android Edge verification required.

## Mastodon early language detection — 2026-11-24

- [Install Shared Floating Menu — All in One 2026-11-24_1.0.6](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-24_1.5.42](src/TranslatePreformattedText.user.js), not both. Use verified post-specific Open Graph locale before asynchronous content hydration; retain the existing post-body fallback.
- **Test:** [GrapheneOS post](https://grapheneos.social/@GrapheneOS/117645038299496084) — reopen and verify whether native Edge translation now starts automatically; no changes to the diagnostic script.

## Mastodon language and report panel — 2026-11-24

- [Install Shared Floating Menu — All in One 2026-11-24_1.0.5](src/SharedMenuAllInOne.user.js) or [Translate Preformatted Text 2026-11-24_1.5.41](src/TranslatePreformattedText.user.js) (not both) — repair a localized Mastodon document language when the primary English post loads.
- [Install Web Diagnostics 2026-11-24_1.2.4](src/WebDiagnostics.user.js) — fit the panel inside the visual viewport, hide the overlapping shared menu while open, keep actions compact, and show the report ID only in the panel.
- **Test:** [GrapheneOS post](https://grapheneos.social/@GrapheneOS/117645038299496084) — reload and check native translation; open the report panel and verify the header, buttons and result remain visible. Android Edge verification required.

## BetaCats 專用功能移交至 blog-bookmarks — 2026-11-23

BetaCats 日期、已讀／收合、熱度、手機排版、背景外連目前由 [BlogBookmarks.user.js](https://github.com/ChrisTorng/blog-bookmarks/blob/main/tampermonkey/BlogBookmarks.user.js) 維護。以下保留舊版歷史變更紀錄，舊版 BetaCats Scripts 不再是維護位置。

## Google Blog embedded-video fullscreen — 2026-11-23
- [Install Fullscreen Game View 2026-11-23_1.3.3](src/FullscreenGameView.user.js) — place HTML5 video and known player-iframe ⛶ controls inside the actual media top-right edge, keeping the complete button visible when the outer player clips overflow. Existing landscape auto-rotation, YouTube Tools and Nitter behavior remain separate. Update this one script and reload the article.
- **Test:** [Google Genie 4 article](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/genie-4-now-available-project-genie/) — each playable video should show ⛶ and landscape fullscreen should rotate; actual Android Edge testing is still required. [Anthropic embeds](https://www.anthropic.com/claude-fable-and-mythos-5-2) — existing YouTube buttons remain available.

# Current updates

Updated: 2026-11-21

## One-install shared floating menu — 2026-11-23

- [Install Shared Floating Menu — All in One **2026-11-23_1.0.1**](src/SharedMenuAllInOne.user.js). Combines the existing archive, mobile, dark and formatted translation scripts without changing the five standalone versions. **Disable** those five before enabling this bundle; no uninstall is needed.
- Every top-level page load checks a small [main metadata file](src/SharedMenuAllInOne.meta.js), outlining ≡ and showing ↥ only if a newer merged version is available. Tapping ↥ opens one installer tab. The first page load after a new installed version shows a short version status.
- **Tests:** [Example article](https://example.org/) — one shared ≡, update menu quiet when current; [BBC](https://www.bbc.com/) — archive source rules preserved; [Xena WordPress](https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/) — mobile action remains and no reload loop. Android Edge still requires native validation.

## Easier Android Edge userscript updates — 2026-11-21

- Already-installed `main` scripts update via Tampermonkey's **Userscript Update → Automatic installation**; choose an appropriate check interval. Translate Preformatted Text **2026-11-21_1.5.37** ([install](src/TranslatePreformattedText.user.js)) now explicitly tracks `main` through `@updateURL` and `@downloadURL`; this metadata fix requires one update, then normal automatic updates can take over.
- The [five-script test-update launcher](tests/SharedFloatingMenuUpdates/index.html) now offers a Microsoft Edge deep link for opening the page outside an in-app viewer. This depends on Android/app link handling; standard external-browser opening is the fallback. PR builds still need manual confirmation.
- PR CI now rejects changed `.user.js` files when their `@version` was not increased. Use an installed version check and a direct PR install link for testing; avoid unnecessary Reinstall.

## Floating menu only: normal touch size on tiny webpages — 2026-11-21

- The shared `≡` and expanded controls maintain their normal 38 × 32 apparent size as Edge shrinks or pinches a page. Position anchoring and manual `↔` remain; article/viewport styles and auto-enlargement are **untouched**. Settings panel remains visible. Update all five together: [All Go Internet Archive 1.3.15](src/AllGoInternetArchive.user.js), [Internet Archive 1.5.15](src/InternetArchive.user.js), [Force Mobile View 2.1.16](src/ForceMobileView.user.js), [Force Dark Mode 2.0.15](src/ForceDarkMode.user.js), [Translate Preformatted Text 1.5.37](src/TranslatePreformattedText.user.js).
- **Tests:** [Xena WordPress article](https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/) — tiny original page, readable `≡`, no page reflow/reload; [OpenSSH release notes](https://www.openssh.org/releasenotes.html) — 1:1 menu size on initial browser auto-fit. Android Edge visual confirmation still required.

## Rollback: Android Edge oversized text and reload loop — 2026-11-21

- [Force Mobile View 2026-11-21_2.1.15](src/ForceMobileView.user.js) — remove the failed Twenty Ten WordPress auto-reflow; return to manual ↔ only. Avoid automatic viewport injection and page reload loops.
- Restore the previous shared menu zoom behavior, retaining other feature updates. Update all five scripts: [All Go Internet Archive 1.3.14](src/AllGoInternetArchive.user.js), [Internet Archive 1.5.14](src/InternetArchive.user.js), [Force Mobile View 2.1.15](src/ForceMobileView.user.js), [Force Dark Mode 2.0.14](src/ForceDarkMode.user.js), [Translate Preformatted Text 1.5.35](src/TranslatePreformattedText.user.js).
- **Tests:** [Xena WordPress article](https://xenaproject.wordpress.com/2026/11/12/and-the-proof-is-checked-in-lean/) — must not reload repeatedly or get giant fonts; [OpenSSH release notes](https://www.openssh.org/releasenotes.html) — shared menu retains prior behavior. This rollback does not yet solve tiny controls on old desktop layouts.

## Large gallery performance and one-click diagnostics — 2026-11-21

- [Install Translate Preformatted Text — 2026-11-21_1.5.34](src/TranslatePreformattedText.user.js) — batch global article scans once per DOM mutation delivery; preserve per-code controls and auto-translation.
- [Install Web Diagnostics — 2026-11-21_1.2.1](src/WebDiagnostics.user.js) — larger panel, hide pairing controls once paired, pinned bottom actions/status, explicit one-click refresh then single automatic structure report after page stabilizes (40-second cap).
- [Install Responsive Scroll Position Indicator — 2026-11-21_1.4.3](src/ResponsiveScrollIndicator.user.js) — keep very long-page gray scrollbar thumb at least 24 CSS pixels tall.
- **Tests:** [VisualBasic.World gallery](https://visualbasic.world/) — verify that images and cards load promptly and the gray edge marker is visible; [Perplexity Decider](https://www.perplexity.ai/hub/blog/perplexity-decider) — English article translation unaffected; [Example.org](https://example.org/) — diagnostics panel close, pairing, and manual/auto controls.


## Large galleries: avoid repeated full-page scroll scans — 2026-11-21

- [Install Responsive Scroll Position Indicator — 2026-11-21_1.4.2](src/ResponsiveScrollIndicator.user.js) — check only changed DOM subtrees during normal updates; throttle full scans on very large dynamic pages. Reload after updating.
- **Tests:** [VisualBasic.World](https://visualbasic.world/) — project gallery loads without extreme delays; [Mastodon nested scroll area](https://mastodon.social/@firefoxwebdevs/115740500373677782) — only real, long, visible scrollports keep gray markers.

## Prose quotations with inline code — 2026-11-20

- [Install TranslatePreformattedText.user.js — 2026-11-20_1.5.32](src/TranslatePreformattedText.user.js) — leave prose-dominated quotations in native browser translation even when they contain many small inline code examples. Code-dominated and nested-code quotations keep manual 譯 controls; preformatted blocks stay manually controlled.
- **Tests:** [Jack.cab siterate article](https://jack.cab/blog/siterate) — the "AI disclosure" quotation should translate automatically without tapping 譯; [Simon Willison quoted code](https://simonwillison.net/2026/Sep/2/claudes-new-system-prompt/) — manual code-block control remains. Live DOM was not available to the assistant; verify in Android Edge.

## Universal web diagnostics — 2026-11-18

- [Install Web Diagnostics 2026-11-18_1.1.1](src/WebDiagnostics.user.js) — the report panel starts hidden, opens above its compact button, and has an always-accessible top-row close button. It is capped to 60% of the viewport height. Update and reload.
- The **Next page refresh** action only arms Console recording: it does **not** reload or upload anything. Refresh manually, then submit when ready.
- **Tests:** [TechSpot](https://www.techspot.com/news/114558-nvidia-deliberately-kept-gpu-prices-high-through-circular.html) — no obstructing panel on entry, open/close works; [Perplexity Decider](https://www.perplexity.ai/hub/blog/perplexity-decider) — report stays accessible after navigation; [Example](https://example.org/) — no auto-upload.
- Pairing uses a one-time 10-character code; after approval, user-initiated reports go to private Cloudflare KV for seven days.

## Readable articles with Google notranslate meta — 2026-11-18

- [Install TranslatePreformattedText.user.js — 2026-11-18_1.5.30](src/TranslatePreformattedText.user.js) — allow native translation of substantial articles blocked by `<meta name="google" content="notranslate">`, while preserving unrelated meta directives, child opt-outs, and short interactive pages. Reload after updating.
- **Tests:** [TechSpot Nvidia article](https://www.techspot.com/news/114558-nvidia-deliberately-kept-gpu-prices-high-through-circular.html) — verified Android Edge reports show an `en-US` article with a global Google `notranslate` marker; check whether automatic translation starts on a new page load. [Perplexity Decider](https://www.perplexity.ai/hub/blog/perplexity-decider) — existing language correction stays intact. Android Edge behavior still needs actual confirmation.

## BetaCat popularity indicators — 2026-11-18_1.9.5

- [Install AutoOpenNewArticles.user.js — 2026-11-18_1.9.5](src/AutoOpenNewArticles.user.js) — highlight **numeric totals only**; the fastest time-adjusted score and comment on the current Latest page independently receive the brightest yellow, with continuous linear fading for the rest. Archives remain neutral. Reload after updating.
- **Tests:** [Latest](https://hackernews.betacat.io/) — compare the yellow highlights and metric tooltips; [Archive](https://hackernews.betacat.io/daily/2026-11-16) — no inferred live heat.


## Nitter fullscreen controls restored — 2026-11-18

- [Install Fullscreen Game View 2026-11-18_1.3.2](src/FullscreenGameView.user.js): render one ⛶ for Nitter poster images and video playback, anchored to the unclipped tweet container instead of the overflow-hidden gallery. Keep CSS-stable scrolling, transparent glyph, and Back-to-exit.
- [Live Nitter video](https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214) — verify the same ⛶ appears before and after Play.

## Fullscreen controls visible on Android — 2026-11-18

- [Install FullscreenGameView.user.js — 2026-11-18_1.2.7](src/FullscreenGameView.user.js) — give each Nitter video a visible top-layer control, even with other videos off screen; detect late ARC game roots. Reload the page after updating.
- **Live HTML test:** [Rendered fullscreen canvas](https://tm-fullscreen-test.christorng.workers.dev/) (not a GitHub source viewer). **Real pages:** [Nitter video](https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214) and [ARC game](https://arcprize.org/tasks/ls20).

## Media-anchored subtle fullscreen button — 2026-11-18

- [Install Fullscreen Game View 2026-11-18_1.3.1](src/FullscreenGameView.user.js): transparent background, muted ⛶ corner glyph, no shadow. Buttons are absolutely positioned in their own media/iframe/game host, not viewport-following; normal scrolling (including nested scrolling) uses CSS only, without JS movement, hiding or edge clamping. Ordinary article photos no longer get buttons; Nitter photo attachments still do. On YouTube watch pages, YouTube Tools remains the only fullscreen control.
- **Check:** [Nitter media](https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214), [rendered canvas](https://tm-fullscreen-test.christorng.workers.dev/), [embedded YouTube](https://www.anthropic.com/claude-fable-and-mythos-5-2). Scroll slowly/rapidly and ensure the icon remains fixed relative to the block.

## Back-only fullscreen fallback, Nitter landscape correction, and YouTube isolation — 2026-11-18

- [Install Fullscreen Game View 2026-11-18_1.3.0](src/FullscreenGameView.user.js): **No × in simulated fullscreen**; use Android Back (same-URL History entry). Cache the Nitter video's pre-dialog aspect ratio to keep landscape rotation despite reparenting and CSS-induced portrait dimensions. On `youtube.com`/`youtube-nocookie.com`, Fullscreen Game View does not mount at all; YouTube Tools remains the single owner of its integrated fullscreen/rotation/speed controls.
- **Test:** [Nitter video](https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214) — landscape fallback fills the sideways view and Back returns to the article; [YouTube mobile watch](https://m.youtube.com/watch?v=zeWBx3AePow) — only the original YouTube Tools fullscreen in the playback-speed toolbar; [Canvas HTML](https://tm-fullscreen-test.christorng.workers.dev/) — use Back to exit fallback. Device-level native fullscreen browser-bar hiding still requires Android Edge confirmation.

## Images, landscape, and Back-to-exit — 2026-11-18

- [Install Fullscreen Game View v2026-11-18_1.2.9](src/FullscreenGameView.user.js): add large still-image controls (including Nitter photo attachments); rotate using intrinsic video/image/canvas dimensions; if media metadata is unknown, use block shape except for YouTube, which waits for true dimensions. In simulated fullscreen, pressing Android Back now consumes one same-URL history entry and restores media; × is lighter and sits in the actual **upper-right of the rotated viewing orientation**. The old native video fullscreen API remains the first attempt, with its actual rejection type recorded for diagnosis.
- **Tests:** https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214 (video), https://tm-fullscreen-test.christorng.workers.dev/ (rendered canvas HTML), https://arcprize.org/tasks/ls20 (game). The Android Edge native-fullscreen result still requires device confirmation; HTML/CSS fallback cannot remove browser chrome.

## Per-block fullscreen entry and explicit fallback exit — 2026-11-18

- [Install Fullscreen Game View 2026-11-18_1.2.8](src/FullscreenGameView.user.js): each game, video, canvas, or known embedded player has its own ⛶ icon just **outside, above the top-right of that block**. The page menu remains separate. Native fullscreen is attempted first even when the permission hint says false; only an actual rejected/unavailable call opens the simulated fallback. Fallback always exposes a top-right × to restore the original page without Android Back.
- **Direct live test page:** https://tm-fullscreen-test.christorng.workers.dev/ (rendered HTML, not a GitHub code listing). Also retest Nitter, ARC Prize, and embedded YouTube. A browser must grant the native Fullscreen API to actually hide its own navigation bars; a modal dialog alone cannot do that. Test on the real Android Edge device before merging.

## Nitter fullscreen and auto-orientation — 2026-11-18

- [Install FullscreenGameView.user.js — 2026-11-18_1.2.6](src/FullscreenGameView.user.js) — use Nitter's real video fullscreen; if blocked, show only its video in a top-layer dialog. Rotate landscape videos automatically and restore the page on exit; portrait stays upright. Disable/uninstall the older **Full Screen** branch copy. Reload after updating.
- **Tests:** [Nitter video](https://nitter.tiekoetter.com/cocktailpeanut/status/2117295340697047214) — playable fullscreen, auto-landscape, Escape/Back restoration; [ARC Prize game](https://arcprize.org/tasks/ls20) — game fullscreen unaffected; [Anthropic videos](https://www.anthropic.com/claude-fable-and-mythos-5-2) — YouTube orientation unchanged; [Nieman Lab](https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/) — no ad-iframe layout shift.

## English article language mismatch — 2026-11-18

- [Install TranslatePreformattedText.user.js — 2026-11-18_1.5.28](src/TranslatePreformattedText.user.js) — detect substantial English articles even when the enclosing site is marked German or another language. Correct only the document language hint; do not rewrite article content or reset it during translation. Reload after updating.
- **Tests:** [Crissy Field English report](https://www.crissyfield.de/research/lovable-en/) — check automatic translation; [Perplexity Decider](https://www.perplexity.ai/hub/blog/perplexity-decider) — keep previous correction; [German-language report](https://www.crissyfield.de/research/lovable/) — do not change genuine German text. Browser auto-translation still requires Android Edge verification.

## Readable article translation opt-out — 2026-11-15

[Translate Preformatted Text 1.5.26](src/TranslatePreformattedText.user.js): allow native browser translation of substantial articles blocked by document-level `translate="no"`, keeping child exclusions and interactive apps unchanged. Test: [Perplexity article](https://www.perplexity.ai/en-GB/hub/blog/teammates-are-agents-for-complex-ongoing-work).

## Shared menu recovery and position reset — 2026-11-15

Restore detached floating controls after page re-rendering; reset position without reloading, and keep the settings panel within the visible viewport. Update all five shared-menu scripts together.

## Fullscreen ad-iframe layout guard — 2026-11-15

- [Install FullscreenGameView.user.js — 2026-11-15_1.2.4](src/FullscreenGameView.user.js) — ignore ordinary advertisement/widget iframes; preserve existing absolute, sticky, or fixed positioning on actual video containers. Reload after updating.
- **Tests:** [Nieman Lab article](https://www.niemanlab.org/2026/11/ai-is-becoming-an-information-gateway-audiences-still-dont-want-it-making-their-news/) — no blank top caused by a false fullscreen target or accidental ad iframe selection; [ARC Prize game](https://arcprize.org/tasks/ls20) — existing fullscreen control remains; [Anthropic embedded videos](https://www.anthropic.com/claude-fable-and-mythos-5-2) — YouTube controls still appear.

## Preformatted translation appearance — 2026-11-15

- [Install TranslatePreformattedText.user.js — 2026-11-15_1.5.24](src/TranslatePreformattedText.user.js) — preserve nested quote styling, preformatted spacing, and GitHub syntax highlighting. Keep rendered Mermaid diagrams in place. Reload after installing.
- Toggle **譯** with browser translation off, then enable it to compare [Substack quote rules](https://simonw.substack.com/p/locating-the-source-of-a-mysterious), [GitHub syntax colors](https://github.com/okf-memory/okf-agent-memory/blob/main/README.md?plain=1), [OpenSSH links and indents](https://www.openssh.org/releasenotes.html), and [plain-text spacing](https://commandlinesystems.com/magic.txt).

## BetaCat browser refresh times — 2026-11-17_1.9.1

- [Install AutoOpenNewArticles.user.js — 2026-11-17_1.9.1](src/AutoOpenNewArticles.user.js) — Latest shows **previous and current browser page-load times**, not site update times. Today: HH:mm; earlier: M/D HH:mm; first use: —. Reload after updating.

**Tests:** [Latest](https://hackernews.betacat.io/) — refresh twice and compare current time with phone clock; [Dated archive](https://hackernews.betacat.io/daily/2026-11-14) — archive navigation stays unchanged.

## Plain-text translation and mobile reading — 2026-11-14

- [Install ForceMobileView.user.js — 2026-11-14_2.1.12](src/ForceMobileView.user.js) — give raw .txt pages a mobile viewport before layout; recognize other single-PRE prose pages when the ≡ handle is physically tiny and reload safely once; keep shared-menu/fullscreen sizes consistent. ↔ OFF restores the original viewport on reload.
- [Install TranslatePreformattedText.user.js — 2026-11-14_1.5.22](src/TranslatePreformattedText.user.js) — auto-enable prose-heavy Markdown source translation, preserve GitHub's independent line numbers and per-line height, keep fenced code unchanged, and restore originals when turned off. Native Edge translation still requires browser support.

**Tests:** [Emacs in the Age of Magic (.txt)](https://commandlinesystems.com/magic.txt) — readable text and controls, automatic translation eligibility, manual original restoration; [GitHub Markdown source](https://github.com/okf-memory/okf-agent-memory/blob/main/README.md?plain=1) — prose auto-enables without merging rows; line numbers remain aligned, fenced code stays unchanged; [HN historical list](https://news.ycombinator.com/front?day=2024-11-08) — no automatic enlargement. Reload after both updates.

## Fullscreen button docking — 2026-11-13

- [Install FullscreenGameView.user.js — 2026-11-13_1.2.3](src/FullscreenGameView.user.js) — match ≡ styling and top docking; default just left of ≡, without automatic avoidance. Dragging may overlap; scroll stays fixed. Reload after updating.

**Tests:** [ARC Prize game](https://arcprize.org/tasks/ls20) — default placement, drag overlap and scroll docking; [Anthropic embedded YouTube](https://www.anthropic.com/claude-fable-and-mythos-5-2) — per-player buttons remain available.

## Hacker News comment-only automatic enlargement — 2026-11-12

- [Install ForceMobileView.user.js — 2026-11-12_2.1.10](src/ForceMobileView.user.js) — automatically enlarge only HN story comments, not lists or profiles. Other sites and manual ↔ are unchanged. Reload after updating.

**Tests:** [Historical list](https://news.ycombinator.com/front?day=2024-11-08) — no auto-enlargement after translation; [Homepage](https://news.ycombinator.com/) — stays compact; [Comments](https://news.ycombinator.com/item?id=46255285) — still auto-enlarges.

## Scroll indicator visibility — 2026-11-12_1.4.0

- [Install ResponsiveScrollIndicator.user.js](src/ResponsiveScrollIndicator.user.js) — show extra markers only when less than half of content is visible; hide mostly off-screen slide-out menus. Reload after updating.

**Tests:** [CBS News mobile drawer](https://www.cbsnews.com/chicago/news/field-museum-karl-patterson-schmidt-deadly-snakebite-diary/) — closed menu has no stray left marker; open/close it to verify. [IndieWeb POSSE](https://indieweb.org/POSSE) — long page retains its right-edge marker.

## Embedded YouTube landscape fullscreen — 2026-11-10

- [Install YouTubeTools.user.js — 2026-11-10_1.8.3](src/YouTubeTools.user.js) — embedded YouTube reports actual video dimensions and handles native fullscreen orientation.
- [Install FullscreenGameView.user.js — 2026-11-10_1.2.2](src/FullscreenGameView.user.js) — give every lazy YouTube iframe its own ⛶ control, including after GIF previews become players; retain Android landscape rotation. Update both scripts, then reload.

**Test:** [Anthropic Fable/Mythos](https://www.anthropic.com/claude-fable-and-mythos-5-2) — play the later GIF/video previews, then verify each inserted YouTube player gets its own ⛶; both fullscreen methods should rotate landscape videos. Android Edge confirmation still required.

## Translate Preformatted Text — 2026-11-07_1.5.20 (test)

[Install TranslatePreformattedText.user.js](src/TranslatePreformattedText.user.js) · Reload open pages after updating.

- Show an independent, borderless translucent **譯↗** at the upper-right of readable iframes. Drag without opening; no saved position, sticky scrolling, or ≡ menu entry.
- Copy iframe HTML into [Iframe Viewer](IframeViewer.html) at christorng.idv.tw/TampermonkeyScripts/. The full source title and URL remain in the query string.
- A reader refresh restores content from per-tab sessionStorage; if unavailable, replace the current tab with its source URL. Delete GM handoffs after import.

**Test:** [Claude Artifact](https://claude.ai/artifact/L8qsMc3SorytGW3LA81nYf), [Iframe Viewer](https://christorng.idv.tw/TampermonkeyScripts/IframeViewer.html), [Astro regression](https://aatishb.com/blog/).

**Status:** Integrated changes remain in a draft PR for Android Edge verification; no Clipboard Viewer or Vercel URL is used.

## BetaCat title-row collapse — 2026-11-07_1.8.2

[Install AutoOpenNewArticles.user.js](src/AutoOpenNewArticles.user.js) · Update Blog Bookmarks separately, then reload.

- Place each collapse arrow in its article's title row; only the title is inset, keeping images and summaries full width. The bookmark star remains accessible on collapsed articles.
- Remove the extra article toolbar row. The page-wide floating collapse button stays unchanged.

**Test pages:** [Latest](https://hackernews.betacat.io/) — arrows share title rows; [Daily archive](https://hackernews.betacat.io/daily/2026-11-06) — summaries retain full width.

## OpenSSH floating menu and five-script updater — 2026-11-07

[Open all five update tabs](tests/SharedFloatingMenuUpdates/index.html) (confirm each Tampermonkey Update).

- [Translate Preformatted Text — 1.5.20](src/TranslatePreformattedText.user.js): OpenSSH formatting fixes and standalone iframe viewing.
- Shared menu — update together: [All Go Internet Archive — 1.3.10](src/AllGoInternetArchive.user.js), [Internet Archive — 1.5.10](src/InternetArchive.user.js), [Force Mobile View — 2.1.9](src/ForceMobileView.user.js), [Force Dark Mode — 2.0.10](src/ForceDarkMode.user.js), and Translate Preformatted Text above. Dock the menu during OpenSSH scrolling; leave space below the updater links. Reload after updating.

**Tests:** [OpenSSH release notes](https://www.openssh.org/releasenotes.html) — ≡ remains reachable during scrolling; [Claude Artifact](https://claude.ai/artifact/L8qsMc3SorytGW3LA81nYf) — no unverified iframe opener.

## Responsive Scroll Position Indicator — 2026-11-07_1.3.16

[Install ResponsiveScrollIndicator.user.js](src/ResponsiveScrollIndicator.user.js) · Reload after updating.

- Use one solid light gray (#C5C9CE) with no gradient or blur, including on long indicators.
- Protect the fill from global dark-mode CSS; retain screen-edge positioning and collapsed-menu visibility.

**Test pages:**
- [Pangram Image 1.0](https://www.pangram.com/blog/introducing-pangram-image-1-0) — closed contents: no inner bar; expanded contents: solid gray bar; outer bar stays solid gray and flush-right.
- [IndieWeb POSSE](https://indieweb.org/POSSE) — solid gray page marker remains visible after scrolling stops.

## RedirectUrls — 2026-11-01_1.6.2

[Install RedirectUrls.user.js](src/RedirectUrls.user.js) · Reload open X/viewer pages after updating.

- Replace the large toolbar with a separate compact floating → below ≡; no page/header layout changes. Click for Meowing, then the original URL; the existing Archive action stays unchanged.
- Keep normal history: X → first viewer → second viewer → X. Back/Forward never repeat the automatic redirect; freshly opening the same X URL redirects again.

**Test pages:**
- [X post](https://x.com/cocktailpeanut/status/1860756706357022812) — follow both arrows, then Back returns through Meowing, Tiekoetter, and the original X entry; reopen the X link to start again.
- [First viewer](https://nitter.tiekoetter.com/cocktailpeanut/status/1860756706357022812) — floating → opens Meowing; Back returns to this first viewer.
- [Second viewer](https://nitter.meowing.monster/cocktailpeanut/status/1860756706357022812) — floating → opens X; Back returns to this second viewer.

Update each listed script independently.
