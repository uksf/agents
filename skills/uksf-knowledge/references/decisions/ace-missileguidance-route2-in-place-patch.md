---
title: "ACE missile guidance: patch in-place on vanilla/3rd-party ammo bases (Route 2) rather than creating duplicate UKSF ammo classes"
summary: "Add ace_missileguidance subclass directly onto vanilla/CUP/3CB ammo classes in place; never create uksf_* duplicate ammo classes that would require rewiring every consumer aircraft pylon."
---

# ACE missile guidance: patch in-place on vanilla/3rd-party ammo bases (Route 2) rather than creating duplicate UKSF ammo classes

Add the `ace_missileguidance` subclass to the existing vanilla, CUP, or 3CB ammo class in place. Never create a duplicate `uksf_*` ammo class, because every aircraft pylon that uses the ammo would then need rewiring.

## Context

When adding ACE missile guidance and/or frag warhead config to 3rd-party ammo classes (vanilla Arma, CUP, 3CB BAF, HAFM, RHS), two approaches exist:

- **Route 1 (ACE convention)**: create a new `uksf_ammo_*` class inheriting the base, add guidance to the child, then repoint every consumer aircraft/vehicle/MANPADS pylon to the new class.
- **Route 2 (in-place patch)**: add `class ace_missileguidance` directly onto the existing vanilla/3rd-party base class via a config patch in the higher-load-order UKSF addon.

## Options considered

- **Route 1 (new duplicate classes)**: clean ACE convention; guidance isolated on the UKSF leaf; no base-class pollution. But: requires auditing every aircraft, vehicle, MANPADS, and static that fires the ammo and rewiring each pylon → enormous surface, fragile to 3rd-party addon updates, and any missed consumer gets vanilla guidance silently.
- **Route 2 (in-place patch on base class)**: all consumers automatically get ACE guidance with no pylon rewiring; ACE's own leaf variant also inherits the patch but wins over it via its own `class ace_missileguidance` override (the leaf stays correct). Lower patch surface and lower maintenance cost. The patch is a standard config override — the `arma-config-syntax` onion-walk rules apply normally.

## Choice

Route 2 for all vanilla/3rd-party ammo bases where the real-life missile has a prox-fuse + frag warhead. Verified in the UKSF A2A prox-frag overhaul (2026-05): 39/39 targeted classes resolved correct guidance type + frag values; all ACE leaf variants still won their own `class ace_missileguidance` values as expected.

## Why

The cost of Route 1 — auditing and rewiring every pylon consumer — exceeds the benefit for UKSF's use case. The UKSF modpack loads after all 3rd-party mods; a single config patch on the base class covers all consumers at once, including any future mod that fires the same ammo. ACE leaf variants (`ace_missile_aim9_aim132`, etc.) are unaffected because their own `class ace_missileguidance` block has priority (specific child beats general base).

## Consequences

- Every new A2A/SAM guidance patch in `uksf_air/addons/weapons/CfgAmmo.hpp` or `ammoSets/` should target the lowest common base that covers all real consumers, not a duplicated UKSF class.
- Verify via runtime probe (spawn/config-read in `arma-dev-test-server`) that the resolved guidance type and prox radius are correct for both the base AND the ACE leaf variant after any change.
- Orphan ammo classes (no platform loads them): skip entirely. Re-audit when platform loadouts change.
- Realism gate: only patch bases whose real-life counterpart has a prox-fuse + frag warhead. SACLOS / wire-guided / MCLOS / impact-only missiles (RBS-70, RPG-32 AA, etc.) get vanilla impact behaviour.
- PROTECTED classes rule is a hard exception: do NOT use Route 2 on any class in the PROTECTED list (the list is in the `uksf/air` repo `AGENTS.md`) — those are shared with UKSF kit by inheritance and cannot be safely patched at the base level.

## Status

Active. Route 2 is the standing approach for all UKSF missile guidance patches.
