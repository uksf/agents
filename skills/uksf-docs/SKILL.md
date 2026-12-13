---
name: uksf-docs
description: "Use when writing or editing a document for the UKSF website docs system, or writing a mechanics or tactics doc in house style. Covers the document model (Mongo metadata plus a Quill Delta content file), the authoring scripts, and the doc format spec. Publishing to production is a maintainer step."
---

# UKSF docs

Author docs for the UKSF website docs system (the `/docs` folder tree, for example JSFAW, Medical, or Sabre) in the established house style. The IR Missile, Doppler Missile, Cardiac Arrest & Coma, and AT Launcher Backblast docs are the examples; their Deltas are in `reference/`.

## Document model

A doc has two layers:

- **Metadata:** the `documentMetadata` Mongo collection. Each **folder** is a document in this collection. The docs it contains live in that folder's embedded `documents[]` array. The path separator is a backslash: `JSFAW\IR Missile Tactics`.
- **Content:** one file per doc, `{docId}.json`, on the website server. The file is a **Quill Delta**, `{"ops":[...]}`, not HTML, because the editor uses `format="json"`.

The website's own API (`/docs/folders/...`) writes both layers and needs a Member JWT.

## Tools

| Script | Role |
|---|---|
| `scripts/delta.py` | Author content. `from delta import Doc, run, GREEN, CORAL, AMBER, BLUE, GREY`. The block and inline split is hidden. `--demo` self-checks. |
| `scripts/render.py` | Read side: `python3 scripts/render.py <delta.json> [more.json ...]` prints the Delta as markdown-like text, to proofread output or read an existing doc. |
| `reference/build_at_doc.py` | Worked example: builds the AT Launcher Backblast doc from resolved config values. |
| `reference/config_resolve.py` | Resolves config values for a doc build. |

## Author a doc

1. Read `references/format-spec.md`.
2. For a new mechanic, follow `references/distillation-workflow.md`.
3. Write the Delta with `delta.py` into a local file under `<scratch>` (`uksf-setup` skill).
4. Proofread it with `render.py`.

## Publish a doc

Publishing writes to production. Do it through the website docs editor, or hand the Delta file to a maintainer. A maintainer's private local-setup notes hold the direct publish procedure.

## References

- `references/format-spec.md` - the full house-style spec: invariant spine, semantic palette, voice, consistency rules, SVG convention, archetype scaffolding. Read before authoring or editing any doc content.
- `references/distillation-workflow.md` - the workflow for turning a mod mechanic (SQF source + resolved config cache) into a doc with parametric diagrams. Read when asked to document a new mechanic from scratch.
