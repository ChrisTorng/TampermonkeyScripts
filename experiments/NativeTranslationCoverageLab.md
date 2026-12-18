# Native Translation Coverage Lab 0.0.5 — experimental, opt-in

Do not merge. Install separately from this branch; existing official scripts remain unchanged. Only the three known URLs are matched. Tested actual Windows Edge with emulated mobile viewport and Tampermonkey 5.5.1, not physical Android.

Wolfram only: retain its server-rendered static Notebook instead of upgrading to interactive rendering. Obtain translated text via native translation, apply missing translated notes progressively near the visible area, skip text already translated by the browser, avoid absolute-positioned cell contents. Original static formulas and images remain. Interactive Notebook functions are not available in this reading experiment. Disable the lab and reload to restore normal interactive behavior. The supplementary translations are separate readable blocks, not true inline native replacement. Reload for repeated tests after Show original.

Verified: 39/39 sampled prose cells had Chinese after scrolling, 0 measured note-to-cell overlaps, 121 original cells, 4 SVG and 7 images retained. [Actual TM run](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50228768227). The interactive variant produced 60 overlaps and was rejected ([comparison](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50228448461)).

ngrok and GitHub retain the experimental compact mode; page may be extremely small while settling, normally up to 35 seconds. No new cross-site regression claim for 0.0.5. GitHub incomplete translation remains unresolved. No external translation service or added network grants.
