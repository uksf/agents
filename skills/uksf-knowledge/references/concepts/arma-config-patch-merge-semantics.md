---
title: "Arma config patch merge semantics"
summary: "When an addon re-opens an existing class, the engine merges properties — but bare re-opens, mis-scoped forward-decls, partial nested overrides, and wrong-level sets fail silently; only the RPT reveals them."
---
# Arma config patch merge semantics

**Claim**: When a higher-load-order addon re-opens an existing class (vanilla/3rd-party) to patch it, the Arma engine *merges* the addon's properties onto the existing class at config-bind time. Several override mistakes fail **silently** — they pass `hemtt check` (which only validates the addon in isolation: syntax + parent presence) and surface **only at runtime in the RPT**. Verified empirically (UKSF air-defence overhaul, 2026-06: five distinct merge bugs, all RPT-caught, none caught by `hemtt check`).

## The silent failure modes

1. **Bare re-open wipes inheritance.** `class X { onlyMyProp = 1; };` where `X` gets its content by inheritance (a fire mode off `CannonCore`/`Mode_*`, a sensor off a `SensorTemplate*`, any subclass with a real parent) drops everything `X` inherited — the engine treats it as a fresh class. Tell: a burst of `Warning Message: No entry '….X.<inheritedProp>'`. Fix: always restate `class X : RealParent { ... };`. (Applies to *any* inheriting class, not just the classic `Sounds` example.)

2. **Forward-decl scope → empty shadow.** A forward declaration creates/references a class at the *lexical scope where you write it*. Mis-scope it and you get a new **empty** class that shadows the real one. Inheriting the shadow (`class X : ThatBase`) wipes every property the real base gave; and an empty `class Foo;` at a config-root scope becomes a real, queried class → `No entry '…/Foo.<prop>'`, `'/' is not a value`, `Size: '/' not an array` cascades. Rule: declare a class at the scope its real definition lives — engine/global base classes at **file root (outside the `Cfg*` container)**; a container subclass name only needed so a child can write `: Name` goes **inside its owning parent class**.

3. **Overriding a 3rd-party nested subclass inherits an empty/parent shell — not the patched class's own members.** Re-opening one sensor / fire mode / turret optic gives you only what you redeclare; unredeclared sibling subclasses and identity properties (e.g. a `componentType`/`simulation` discriminator) are silently dropped — even though the one value you set reads back correct. Fix: **replicate the complete member** (all siblings + identity props), changing only your target.

4. **Property read-level — top-level set is a no-op.** The engine reads many properties from a nested context, not the class top: weapon AI/ballistic props from the active **fire mode**, sensor ranges from the **sensor component**, etc. Setting them at the class top when the engine reads them from a sub-context changes nothing. (Concrete: `aiDispersionCoefX/Y` on a multi-mode weapon is read from the firing **mode**, not the weapon top level.) Set on the base sub-class the others inherit so one override propagates.

5. **Patch with the wrong parent re-parents the class.** `class X : P2 { onlyMyProp = 1; };` where the real parent is `P1` moves `X` (and every child) under `P2`; everything not set locally now comes from `P2`. Same for a nested class: `class Turrets : Turrets` on a class whose original `Turrets` had **no** parent pulls in the parent class's turrets. Tell: `Updating base class 'P1'->'P2', by '<your addon>'`. UKSF audit 2026-10-04 found 15+ of these, e.g. RHICC inheriting the vanilla speedboat turrets, S-5 rocket under `BulletBase`, Chernarus civilians under `SoldierWB`, L85A2 AFG tan/green losing their textures, fuel-patch classes re-parented. Fix: copy the parent from the original config (config dump), or declare the nested class without a parent when the original has none.

## Verifying (the only way to catch these)

`hemtt check` can't see merge-time behaviour. Load the patch in-engine: force-load each touched class (spawn vehicles; instantiate weapons/ammo on a unit; scope-0/1 abstract bases can't be `createVehicle`'d — read their resolved config instead), read back resolved values **plus siblings/identity props**, and scan the RPT. `No entry …`, `'/' is not a value`, `Size: '/' not an array` (usually in cascades) = real defects. `Updating base class X->…` is normal merge info when another mod emits it, but **every line attributed to a UKSF addon must be checked** against the original parent (failure mode 5); never remove the patch, fix its parent. Treat nothing as benign by assumption.

See the `arma-config-syntax` skill for the actionable patterns/idioms; this page is the engine-behaviour rationale.
