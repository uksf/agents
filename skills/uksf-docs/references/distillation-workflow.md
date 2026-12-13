## Phase 2 - distilling mod mechanics into a doc

Turning a request like "document AT backblast" into a published doc. Proven on
`Sabre\Field Manuals\AT Launcher Backblast` - its build lives in `reference/` as a
worked example.

1. **Find the system in source.** Grep the addon trees (`ace/addons`,
   `modpack/addons`, `uksf_air/addons`) for the feature. Read the actual functions -
   the effect maths, the event handlers, the config properties they read. That maths
   is the doc's spine; never paraphrase it from memory.
2. **Confirm which system is authoritative.** UKSF often overrides or replaces stock
   ACE. Check `modpack/cba_settings.sqf` for forced settings and whether a `uksf_*`
   addon supersedes the stock one. If two systems could both apply, ask which is in scope.
3. **Get the real numbers from the config cache, not by hand.** Per-item static config
   (weapon/vehicle/ammo properties) comes from the resolved dump `config_<v>.cpp`
   (arma-config-cache skill; refresh it as that skill says if it is not
   already local - it is ~130 MB). Resolve **per property** up the inheritance chain - a
   class usually sets only some values and inherits the rest.
   Run the arma-config-cache resolver `scripts/config-resolve.mjs` (its `references/query-recipes.md`).
   Watch for `ace_*_priority`: a magazine/ammo can outrank the weapon.
4. **Scope with the owner.** One doc vs many, which items, which folder - ask (see the
   AskUserQuestion forks used for the AT doc).
5. **Author with `delta.py`; generate diagrams parametrically.** Drive every SVG off the
   real numbers - don't eyeball geometry. `reference/build_at_doc.py` shows the pattern:
   `cone_svg` / `compare_svg` / `anatomy_svg` generators, dark `#1a1a1a` bg, the palette,
   one shared px-per-metre scale so diagrams compare directly.
6. **Verify the diagrams by looking at them.** Render each SVG to PNG
   (`qlmanage -t -s 800 -o <dir> file.svg` on macOS) and open it - check for label
   clipping, overlaps, and correct geometry. Note: qlmanage pads to a square, so ignore
   the letterbox bands. Fix and re-render until clean.
7. **Proof and hand off.** `render.py` the Delta to proofread, then publish it as
   `SKILL.md` section "Publish a doc" says.

Source of truth: config values → the config cache; runtime behaviour/formulas → the SQF
source. Never invent a number.
