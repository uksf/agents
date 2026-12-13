---
name: arma-config-syntax
description: "Use when editing or discussing any Arma 3 config file (.cpp/.hpp) in any addon repo — modpack, uksf_air, ace, acre2, CBA, ZEN, or others. Covers class definitions, inheritance chains, forward declarations, properties, macros (CBA+UKSF), and HEMTT lint rules. Pair with arma-config-cache to look up an existing class's inheritance chain."
---

# Arma config syntax

Reference for editing `config.cpp` / `*.hpp` in Arma 3 addons. Covers the rules — not the patterns. For class lookups in the released modpack use `arma-config-cache`.

## When to use

- Adding a new class to `CfgVehicles`, `CfgWeapons`, `CfgGlasses`, `CfgPatches`, etc.
- Overriding properties or subclasses on a class owned by another mod / vanilla
- Walking up an inheritance chain to forward-declare parents for a patch
- Debugging "class's parent is not present" HEMTT errors (L-C04) or unexplained class breakage
- Debugging runtime RPT config warnings (`No entry`, `'/' is not a value`) from a config patch — see `references/eden-and-verification.md`
- Reviewing config-side changes in a PR

## File types

| File | Purpose |
|------|---------|
| `config.cpp` | Entry point. Defines `CfgPatches` and includes other Cfg files. |
| `*.hpp` | Header fragment included via `#include "file.hpp"`. Suffix is convention only. |
| `model.cfg` | Skeleton + animation bindings. Out of scope for this skill. |

`#include` is literal text substitution — no trailing semicolon. Path is relative to the including file unless an absolute `\u\uksf\...` path is given.

## Core classes

Top-level config containers — everything you define lives inside one:

- `CfgPatches` — addon metadata, required addons, units/weapons lists. **Mandatory** for each PBO.
- `CfgVehicles` — characters, backpacks, vehicles, ammoboxes, modules, ground holders
- `CfgWeapons` — weapons, accessories, headgear, uniforms, vests
- `CfgGlasses` — facewear
- `CfgAmmo`, `CfgMagazines`, `CfgFunctions`, `CfgEventHandlers`, etc.

## Class definition — the four forms

```cpp
class Foo;                          // (1) forward declaration of existing external class
                                    //     OR an empty new class if Foo doesn't exist elsewhere
class Foo {};                       // (2) new empty class with body
class Foo : Bar { ... };            // (3) new class inheriting Bar, with overrides
class Foo : Bar;                    // (4) forward decl of existing Foo, asserting it inherits Bar
```

Form (1) is the workhorse for declaring **existing** classes you don't own. Form (3) is for defining or overriding. Form (4) shows up when walking a chain.

## Inheritance — the load-bearing rule

A child inherits **all** properties and subclasses of its parent. Override by redefining with `: Parent`. Wipe by redefining without `: Parent` (footgun — see `references/override-patterns.md`).

**The chain rule**: every `: Parent` reference must be reachable from the current scope. To reach a class owned elsewhere, declare the chain lazily — walk up only as far as you must, no further.

## References

- `references/override-patterns.md` — the nested-subclass and deep-chain override patterns, the forward-declaration empty-shadow trap, the property-read-level no-op trap, and the full list of silent-failure footguns HEMTT will not catch. Load before writing any override on a class you don't own.
- `references/macros-and-hemtt.md` — property syntax rules, `CfgPatches` shape, `#include` conventions, the CBA/UKSF macro set, and the HEMTT lint code table. Load when writing a new class from scratch or chasing a lint error.
- `references/eden-and-verification.md` — file-level conventions (tabs, BOM, UK spelling), Eden module inheritance, the patch-a-vanilla-class workflow, and how to verify a patch against the RPT once HEMTT is clean. Load before and after patching a third-party or vanilla class.
