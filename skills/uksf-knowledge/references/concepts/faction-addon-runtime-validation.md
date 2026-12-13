---
title: "Faction addon validation needs VR-spawn + RPT, not just hemtt check"
summary: "A clean `hemtt check` proves a faction addon rapifies, not that units are playable: loadout and identity defects surface only on a VR spawn in the server RPT."
---

# Faction addon validation needs VR-spawn + RPT, not just hemtt check

`hemtt check` on a new UKSF faction addon is **green-blind** to a whole class of defects because forward-decl stubs satisfy the config parser and loadout/identity resolution only happens at runtime. A clean `hemtt check` proves the config rapifies, not that units are playable.

## What hemtt check misses (all caught only in the server RPT)

- **Invalid magazine/weapon classname in a loadout** (e.g. a fused/typo'd class). RPT: `Error: creating magazine <class> with scope=private`. The item silently never loads.
- **Loadout capacity overflow** — magazines[] exceed uniform+vest capacity. RPT: `soldier[<class>]:Some of magazines weren't stored in soldier Vest or Uniform?`. Excess mags are dropped/lost. Fix by trimming spares or moving launcher rounds into a backpack.
- **Invalid `identityTypes` language token** — bare `LanguagePOL` does not exist; the valid token is `LanguagePOL_F` (the `_F` suffix form). Wrong token silently falls back to default voices. hemtt does not validate identity tokens.
- **Missing `requiredAddons` for cross-faction inheritance** — when a faction subclasses another uksf faction's class (e.g. `uksf_cdf_CH146_Tpt`, `uksf_vaf_C130J`), the owning addon must be in `requiredAddons`. hemtt passes anyway (engine merges the full config regardless of PBO order), so it is a load-order/convention gap, not a hard failure.

## Also verify against the base class, not the sibling faction

Before flagging a missing property against a sibling faction's precedent (e.g. VAF sets `scopeCurator = 2` on statics), check the **base class** first. The CUP static bases (`CUP_B_2b14_82mm_CDF`, `CUP_B_DSHKM_ACR`, etc.) already carry `scopeCurator = 2`, so the subclass inherits it and does not need to re-set it. `INVENTORY_EMPTY` is genuinely required though — base cargo is not cleared by inheritance.

## Canonical validation method

Spawn **every** faction class in a VR world on the dev test server, then grep the server RPT. Build the class list from `CfgPatches` `units[]`; in the SQF distinguish men via `isKindOf "CAManBase"` (`createUnit` into a group) from vehicles/statics (`createVehicle`); grid-space ~50m so nothing collides. Abstract bases (`scope = 0`) fail `createVehicle` with `Cannot create entity with abstract type` — expected, filter to scope>=1. Grep RPT case-insensitive for: `not found`, `not fitting`, `error: creating`, `weren't stored`, `cannot load`.

Related: [Arma config patch merge semantics](arma-config-patch-merge-semantics.md) (only RPT reveals silent merge failures), [Arma headless-client spawning](arma-headless-client-spawning.md).

Evidence: uksf/modpack PR #1198 (SAF faction) review, 2026-07-24 — VR-spawn of all 53 classes surfaced a fused magazine class and 4 capacity overflows that hemtt check passed clean.
