# Native Translation Coverage Lab 0.0.6 — experimental, opt-in

Do not merge. Existing official scripts remain unchanged. Only the three known URLs are matched. Tested actual Windows Edge with emulated mobile viewport and Tampermonkey 5.5.1, not physical Android.

Wolfram: static reading mode remains the validated strategy. Native translation is preferred; for missing translation, progressive notes appear as the viewport approaches. Clearly prose-only cells are reversibly hidden once a translated block is safely visible. Uncertain/mixed cells retain original first and Chinese translation after, indented. Original cell DOM is retained, no original formulas, SVG, image, code or links are intentionally deleted. Interactive Notebook mode remains unavailable in this experiment; disable the lab and reload to use it. Reload for repeated tests after Show original.

Regression: all 39 sampled prose cells had Chinese, 21 received Chinese-only replacements, 7 used native translation and 11 were bilingual. Across the entire notebook, 22 original wrappers hidden reversibly and 50 bilingual notes; 0 measured overlaps and 0 bad-order bilingual notes; 121 original cells, 4 visible SVG, 7 visible images retained. [Actual TM run](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50256851996). The interactive variant in previous testing produced 60 overlaps and was rejected.

ngrok and GitHub retain the experimental compact mode; page may be extremely small while settling, normally up to 35 seconds. No new cross-site regression claim for this version. GitHub incomplete translation remains unresolved. No external translation service or added network grants.
