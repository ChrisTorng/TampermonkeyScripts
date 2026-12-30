# [Tampermonkey Scripts](https://github.com/ChrisTorng/TampermonkeyScripts)

![Project preview](docs/project-preview.webp)

Actual ControlButtons test page using the current shared userscript menu in an isolated browser.

Browser utilities for [Tampermonkey](https://www.tampermonkey.net/).

[Current updates](CurrentUpdates.md) · [Test cases](TestCases.md) · [Floating menu](FloatingMenu.md)

## Install

Install Tampermonkey and enable **Allow User Scripts** / Developer mode in your browser. Click the script link, confirm Install/Update, then reload the target page. If Android Edge reports Invalid Userscript, import the raw script URL through Tampermonkey Dashboard → Utilities → Import from URL (or Import from file).

## Single-install option

### [Shared Floating Menu — All in One](https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/SharedMenuAllInOne.user.js)

All six shared-menu tools: archive shortcuts, archive redirects, mobile readability, dark mode, formatted-text translation, and on-demand image OCR. Disable the six standalone scripts when using the bundle. The ≡ menu highlights available updates; reload the page after installation.

## Shared floating-menu scripts — update together when the menu changes

### [All Go Internet Archive User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AllGoInternetArchive.user.js)

Offer a manual Unwall or Internet Archive action in the shared floating menu, highlight Unwall support, and mark Archive Today links.

### [Internet Archive User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/InternetArchive.user.js)

Send most paywall articles to [Internet Archive](https://web.archive.org) for archiving, hide fixed titles, and offer an [Archive Today](https://archive.is) fallback.

### [Force Mobile View User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceMobileView.user.js)

Improve tiny mobile text and prose-only pages, auto-enlarge Hacker News discussions (not listings), and retain manual / URL-based ↔ controls.

### [Force Dark Mode User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ForceDarkMode.user.js)

Force dark colors with a shared-menu ☽ toggle and URL-based auto-enable.

### [Translate Preformatted Text User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslatePreformattedText.user.js)

Translate formatted prose without losing layout, unblock readable articles with root or meta translation opt-outs, and correct misleading English language labels. Prose quotations with inline code translate normally; code-heavy quotations keep manual controls. The independent 譯↗ reader is also supported. Unwall translations appear in the original article layout.

### [Image Text OCR User Script](https://raw.githubusercontent.com/ChrisTorng/TampermonkeyScripts/main/src/ImageTextOCR.user.js)

Recognize image text locally on request or when opening a standalone image, and expose it for browser translation.

## Independent scripts — update individually

### [Unwall Translation Reader](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/UnwallTranslation.user.js)

Retired. Disable this script after updating All in One or Translate Preformatted Text.

### [Web Diagnostics User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/WebDiagnostics.user.js)

Universal opt-in web diagnostics with automatic running-script and bundled-module versions, a local 30-day recent-version history, optional imported installed-script inventory, temporary per-tab/page script execution controls (apply and reload), default viewport reconstruction, sanitized DOM/CSS, bounded same-origin iframe translation statistics including Unwall, and private paired Cloudflare reporting (one-day retention).

### [Hacker News Comments User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HackerNewsComments.user.js)

Add an article button for Hacker News comments, including pages reached through redirects.

### [RedirectUrls User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedirectUrls.user.js)

Redirect X posts to Lightbrd, then use the shared menu arrow for TwStalker and the original post. Preserve browsing history and retry raw userscript installation once.

### [Reddit Hide App Popup User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/RedditHideAppPopup.user.js)

Hide Reddit mobile-app blocking prompts and restore scrolling without redirecting.

### [Archive Today User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArchiveToday.user.js)

Redirect NYMag and other selected paywall pages to [Archive Today](https://archive.is), hide prompts, and jump into the content.

### [The Neuron Daily User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TheNeuronDaily.user.js)

Hide non-essential elements on [The Neuron Daily](https://www.theneurondaily.com/) to keep focus on the main content.

### [Hide Banner User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/HideBanner.user.js)

Hide/click/scrollTo elements on specific sites for better reading experience:

### [Fix Floating Elements User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FixFloating.user.js)

Turn floating toolbars and sticky overlays into scrollable elements on:

### [Articles External New Tab User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ArticlesExternalNewTab.user.js)

Open supported article links in background tabs with a ↗︎ indicator on:

### [Auto Open New Articles User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/AutoOpenNewArticles.user.js)

Open newly published articles from Taipei Astronomical Museum, The Neuron Daily and Wiwi Blog. BetaCats reading functionality now belongs to [blog-bookmarks](https://github.com/ChrisTorng/blog-bookmarks).

### [Coding Diff Optimizer User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/CodingOptimizer.user.js)

Stretch Git diffs edge-to-edge and slim line numbers on [ChatGPT Codex tasks](https://chatgpt.com/codex) and [GitHub](https://github.com/).

### [Responsive Scroll Position Indicator User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/ResponsiveScrollIndicator.user.js)

Keep solid-gray scroll markers only for long, truly visible page and nested content.

### [Translation Crash Guard User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/TranslationCrashGuard.user.js)

Prevent machine-translation DOM rewrites from crashing dynamic web applications.

### [Google Translate Page Toggle User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/GoogleTranslate.user.js)

Toggle the current page between original and Google Translate with Ctrl+Alt+S.

### [YouTube Tools User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/YouTubeTools.user.js)

Control YouTube playback speed and Android Edge fullscreen; rotate landscape embedded videos automatically.

### [Fullscreen Game View User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/FullscreenGameView.user.js)

Show visible fullscreen controls on embedded videos, rotate landscape media, and preserve Nitter poster and Back behavior.

### [Better Discord User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/BetterDiscord.user.js)

Simplify Discord input buttons; keep Android Edge keyboard layout unchanged by default, with opt-in diagnostics and experimental repair.

### [Medium Auto Reload Once User Script](https://github.com/ChrisTorng/TampermonkeyScripts/raw/main/src/Medium.user.js)

Reload [Medium](https://medium.com/) and Medium-powered domains once per session to avoid hangups.

BetaCats-specific reading and bookmark functions are maintained in [Blog Bookmarks](https://github.com/ChrisTorng/blog-bookmarks/blob/main/tampermonkey/BlogBookmarks.user.js).

## License

[MIT License](LICENSE).
