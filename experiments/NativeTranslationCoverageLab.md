# Native Translation Coverage Lab — experimental, opt-in only

Do not merge or distribute through the regular userscript catalog. Install the separate `NativeTranslationCoverageLab.user.js` from this branch only for manual device testing. It does not replace Shared Floating Menu or Translation Crash Guard.

The implementation is from the real Tampermonkey 5.5.1 run (commit c08e9afa62aa92c22272cfb107cac15de61da014), v0.0.1. Only the metadata match scope was narrowed to the three tested URLs. Desktop Edge with emulated mobile viewport, not a physical Android device.

- Wolfram: all 39 sampled prose blocks had Han text, inserted as companion text near original cells; original 121 cells, 177 SVG and 6 images retained. Formula correctness and exact alignment not confirmed. [Run](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50177152392)
- ngrok: 215/249 observed blocks had Han text after normal zoom restoration. Not a guarantee of complete semantic translation. [Run](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50177630031)
- GitHub issue: failed, translation disappeared. Extending timeout also failed; the longer-timeout variant is intentionally not distributed. [Run](https://github.com/ChrisTorng/TampermonkeyScripts/actions/runs/50178117068)

The ngrok/GitHub viewport may be extremely small while settling (up to ~35 seconds, normally), then returns to normal. If it stays unusable, disable the lab and reload. The experimental Wolfram translation is additive rather than inline and Show original removes companions; a subsequent translate is not guaranteed to re-create them. Reload for repeat tests. No extra translation API or grants are used.

Please test the first native auto-translation without pressing Show original or Translate; record actual translation of beginning/middle/end and screenshot/diagnostic report. Disable or uninstall the experiment after testing. Main scripts remain unchanged.
