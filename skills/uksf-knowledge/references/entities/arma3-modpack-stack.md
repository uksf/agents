---
title: "Arma 3 modpack stack (UKSF)"
summary: "Toolchain + dependencies for the UKSF Arma 3 modpack. HEMTT (build), CBA (framework), ACE3 (realism), ACRE2 (radios), arma-rs (Rust extension), BI wiki (SQF reference)."
---

# Arma 3 modpack stack (UKSF)

**TL;DR**: Everything the UKSF modpack depends on to build, run, and debug. Same toolchain used by ACE3, ACRE2, ZEN, and most serious community modpacks — knowledge transfers freely.

## What

The UKSF modpack (repo `uksf/modpack`) is a collection of Arma 3 addons (`.pbo` archives) built on CBA, bundling per-addon SQF scripts, config overrides, and a Rust extension DLL for HTTP bridging to the UKSF API. The stack below is the set of external tools + dependencies that make it buildable, runnable, and testable.

## Stack

### Build
- **HEMTT** — PBO compiler. Commands: `dev`, `build`, `check`, `release`, `launch`. Config in `hemtt.toml`. Replaces BI's Addon Builder + pboProject.

### Framework / runtime dependencies
- **[CBA_A3](../sources/cba-a3.md)** — foundational mod. XEH lifecycle, event handlers, settings, keybinds, PFH, hashmaps, function caching. GPLv2 with call-exception. Mandatory dependency of every UKSF addon via `loadorder`.
- **ACE3** — realism overhaul (medical, ballistics, interaction, explosions). UKSF addons integrate with ACE medical + interaction.
- **ACRE2** — radio mod for realistic in-mission comms. See [base64 positional sound injection](../concepts/acre2-base64-positional-sound-injection.md).

### Native extension
- **[arma-rs](../sources/arma-rs.md)** — Rust framework for Arma 3 C FFI extensions. Basis of UKSF's `uksf_x64.dll` HTTP bridge (`extension/` in modpack).

### Reference
- **BI Community Wiki scripting commands** — authoritative SQF reference. **WebFetch blocked (403)** — use browser/Playwright for lookups.

## Source tree conventions (UKSF modpack)

- **Prefix**: `uksf`
- **Main prefix**: `u` → full path `\u\uksf\addons\<component>\`
- Per-addon layout: `$PBOPREFIX$`, `script_component.hpp`, `config.cpp`, `CfgEventHandlers.hpp`, `XEH_preStart.sqf`, `XEH_preInit.sqf`, `XEH_postInit.sqf`, `XEH_PREP.hpp`, `initSettings.sqf`, `functions/fnc_*.sqf`, `data/`.
- Dependency chain: `loadorder` → `main` → `common` → feature addons.
- Configuration modes: `development` / `rc` / `release` via `addons/main/script_configuration.hpp`.

## Critical macros (CBA + UKSF)

| Macro | Meaning |
|---|---|
| `ADDON` | `uksf_<component>` |
| `GVAR(name)` | `uksf_<component>_name` (scoped global) |
| `QGVAR(name)` | quoted string version |
| `EGVAR(other,name)` | cross-component global |
| `FUNC(name)` | `uksf_<component>_fnc_name` |
| `PREP(name)` | compile `functions/fnc_name.sqf` |

## Lint rules enforced (`hemtt check`)

- **L-S19 Unneeded Not**: `!(a isEqualTo b)` → `a isNotEqualTo b`
- **L-S18 Vehicle check**: `vehicle _x == _x` → `isNull objectParent _x`
- No tabs (spaces only in `.sqf` / `.cpp` / `.hpp`)
- No BOM
- Balanced brackets

## Quirks / gotchas

- **SQF has no lexical closures** — code blocks stored for later execution (event handlers, PFH, hashmaps) do NOT capture `private` vars. Use GVARs.
- **Hashmap iteration order is nondeterministic** — see hashmap-iteration-nondeterminism.
- **Rust DLL must be `_x64.dll`** — Arma 3 64-bit convention.
- **HEMTT omits niche features by design** — if an obscure addon breaks, the fix is usually "modernise the addon".
- **No tabs / no BOM** errors from `hemtt check` are easy to miss if editor auto-inserts them.

## Used by

- UKSF modpack (repo `uksf/modpack`)
- UKSF air addons (repo `uksf/air`)
- UKSF AI addons (`ai` checkout)
- UKSF Zeus addons (`uksf_zeus` checkout)
- Apache, USAF, F35 addons (separate repos, same toolchain)

## See also

- [uksf-api-stack](uksf-api-stack.md) — .NET backend the modpack HTTP-bridges into via `uksf_x64.dll`
- SQF conventions + gotchas:
  - [sqf-deleteat-negative-safe-noop](../concepts/sqf-deleteat-negative-safe-noop.md)
  - [eden-module-inheritance-chain](../concepts/eden-module-inheritance-chain.md)
  - [cba-parsejson-hashmap-return](../concepts/cba-parsejson-hashmap-return.md)
  - [arma-headless-client-spawning](../concepts/arma-headless-client-spawning.md)
