## Format spec

The three exemplars in `reference/` (`ir.json`, `doppler.json`, `cardiac.json`) are
the source of truth - `render.py` them to read. What's **invariant** vs
**archetype-specific**:

### Invariant spine (every doc)

- **H1 title**, then an optional **italic scope subtitle** stating what the doc covers
  and that every figure is the live code/setting (not lore, not how-to-in-theory).
- Every number is pulled from the actual mod code or server setting. No hand-waving.
- **Sections that walk the mechanic in causal order** where a step-by-step genuinely
  helps - a kill chain (lock -> track -> filter -> terminal) or a state flow
  (entry -> arrest -> coma -> death). Number the H2s when the order is itself the point;
  plain sections otherwise. Not every doc needs a chronological skeleton (see Consistency).
- **Embedded SVG** diagrams (`d.svg(...)`) placed where they illuminate a step.
- **Blockquote pull-outs** for takeaways, and the recurring **green "what works" /
  coral "what doesn't"** contrast. This contrast is invariant; its *packaging* is not
  (a dedicated section in the missile docs; inline per-section blockquotes in cardiac).
- A **consolidated close**: a cheat-card, and/or a "what the code responds to and what
  it ignores" list, and/or an italic grey settings footnote.
- **Section spacing** - the docs breathe: a blank line (two before an H1, one before an
  H2/H3), a blank line on **each side of every embedded image**, and a blank line on
  **each side of a callout blockquote group** (a run of consecutive quotes, e.g. a Brief
  cheat-card, stays tight internally but is fenced off from the content around it).
  `delta.py` inserts all of this automatically - don't hand-add `blank()` before
  headings/images/quotes, and don't omit the spacing by writing raw ops. A cramped,
  gap-less doc is the tell that spacing was skipped.

### Semantic palette (fixed meaning - do not invent colours)

`GREEN #7fb685` works / good · `CORAL #d99694` fails / danger / "does not work" ·
`AMBER #e0b074` caution / partial / last-ditch · `BLUE #8ab4d4` neutral aside ·
`GREY #9a9a9a` fine-print / settings footnote. Bold for key terms; colour for verdicts.

### Voice

Mechanism, then verdict. Carry a mechanism in one breath, then land a short blunt
verdict ("Chaff is theatre.", "flies stupid until energy gone."). Fragments and
verb-first lines are fine. The code is the physics: state its behaviour as fact ("IR
missiles in this code cannot lock ground vehicles", "No engine-heat modelling"), and
fence off non-facts inline ("_Not a tactical factor_"). Arrows are fine for cause and
effect (`spike lost -> lock drops`). Dry wit is allowed but rationed - roughly one
flourish per section, and dry beats none.

Adapt to the reader's stance. When they're an **actor** (pilot defending against a
missile): second person, imperative, tactical - "turn into it, pump flares straight".
Reserve second person for the reader's own consequence; the threat is "he"/"the
shooter". When they're **observing a system** (medic reading the casualty state
machine): neutral, expository - "the engine reads the vitals and fires one event".

### Consistency (matters more than any single rule)

Docs must feel like one author. Same conventions within a doc and across the set:

- **Never em dashes or en dashes** (project-wide hard rule). Use `" - "` for a
  parenthetical break, `"X to Y"` or `"X-Y"` for a range. `delta.py`/authoring must
  emit plain hyphens; grep the output for the em-dash (U+2014) and en-dash (U+2013)
  code points before publishing (count should be zero), including inside SVG text.
- **State a value once, reuse the same number.** If two framings are genuinely needed
  (e.g. a `60°` half-angle vs the `120°` fan a player pictures), convert explicitly the
  first time and then reuse - never silently switch forms between sections.
- **Units and numbers:** the `°` symbol (not "degrees"); no trailing zeros in prose
  (`0.7`, not `0.70`); bold key figures inline and interpret them immediately
  (`peak 0.7 -> usually drops the man`).
- **Palette meaning is strict** (see above) - green works, coral fails, amber
  conditional, blue neutral, grey provenance. Never repurpose a colour.
- **Brief cheat-card:** italic **and** coloured scenario labels, each answered in a
  clause or two.
- **Provenance:** a numbers-heavy doc ends with a grey italic footer naming the
  settings/config it drew from.
- **Structure is not fixed.** A numbered chronological walkthrough is one tool, used
  only where a step-by-step genuinely helps - not a mandated skeleton. What must always
  be present is the green "what works" / coral "what doesn't" contrast; its packaging
  (a dedicated red section, or inline per-section callouts) is free.

### SVG convention

Dark background `#1a1a1a`, system font stack (`-apple-system, BlinkMacSystemFont,
sans-serif`), the same palette as the prose, a title + small grey caption line,
labelled actors/vectors. Top-down or side-view schematics, not decoration - each one
carries a specific point the prose makes. Generate them parametrically off the real
numbers (see `reference/build_at_doc.py`), and render each to PNG with
`qlmanage -t -s 900 -o <dir> file.svg` to eyeball before publishing.

Conventions that keep a diagram legible:
- **Distance/range rings span the full arc from the origin** (e.g. a 180° semicircle
  from the firer), not clipped to the shape being drawn - clipped rings collide with
  the shape's own edges and read as noise.
- **Intensity encodes magnitude the intuitive way:** brightest/strongest at the source,
  fading out - and say so in the caption ("brightest near the firer, fading with
  distance"). Don't let a flat fill imply a uniform value where the mechanic falls off.
- Keep dashed lines rare - reserve one dash style for one distinct thing (e.g. a single
  contour), so it stands out instead of blurring into ticks and rings.
- **When shapes share a tier colour and overlap** (the palette is fixed, so two lethal
  items are both coral), tell them apart by stroke: bigger/primary solid, the next
  dashed, and put a matching solid/dashed line sample in the legend. Don't invent
  off-palette colours to disambiguate.
- **Label bare numbers.** A value on its own ("0.7") is noise to a reader; give it its
  unit or referent ("0.7 damage", "15 m"). Captions must say something a player can act
  on, not describe the drawing ("damage peaks at 0.7 closest to the firer", not
  "brightest near the centre").

### Archetype scaffolding - pick by what the doc targets; don't force-fit

- **Tactical counter-play** (you vs a threat - the missile docs): kill chain →
  `# Defences` (green) → `# What does NOT work` (coral) → `# Defensive matrix`
  (H3 per platform, bullet verdicts) → `# Brief` (blockquote cheat-card, one coloured
  line per scenario).
- **System mechanics** (how a subsystem behaves - the cardiac doc): overview + state
  diagram → per-stage H2 with per-stage "what works / what doesn't" blockquotes →
  `# What the code responds to - and what it ignores` → settings footnote.

A new doc (e.g. AT backblast/overpressure) may be a hybrid. Choose the scaffolding
that fits its target; keep the invariant spine, palette, voice, and SVG convention.
