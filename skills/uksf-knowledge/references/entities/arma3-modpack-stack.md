---
title: "UKSF Arma 3 modpack stack and knowledge map"
summary: "Start page for UKSF Arma work: repos (uksf/modpack, uksf/air, UKSF ACE fork, uksf/tooling), HEMTT build, CBA, ACE3, ACRE2, the arma-rs uksf_x64 extension, source conventions and macros, and which topic page answers which question."
---
# UKSF Arma 3 modpack stack and knowledge map

Read this page first for UKSF Arma work. It lists the repositories and tools, then the topic page for each kind of question.

## Repositories

| Repository | Content |
|---|---|
| `uksf/modpack` | The main mod: SQF components and config under `addons/`, the Rust extension under `extension/`, dependency patch manifests under `patches/`, test harnesses under `dev_harness/`. |
| `uksf/air` | Aircraft, air weapons, and missile config. Its `AGENTS.md` holds the PROTECTED class list. |
| UKSF ACE fork (branch `uksfcustom`) | ACE3 with UKSF fixes, for example missile proximity fuzes and driver-seat fired routing. |
| `uksf/tooling` | `uksf-patcher` and `uksf-sign`, used by the modpack build. |
| `uksf/api`, `uksf/web` | The website and the API that builds the modpack and runs servers. See [uksf-api-stack](uksf-api-stack.md). |

## Toolchain and dependencies

- HEMTT (hemtt.dev) builds the PBOs (`hemtt dev`, `build`, `check`, `release`, `launch`). `hemtt check` validates syntax and parents only; see [arma-config-patching](../concepts/arma-config-patching.md) for what it cannot see.
- [CBA_A3](../sources/cba-a3.md): XEH lifecycle, events, settings, keybinds, PFH. Every UKSF addon depends on it through `loadorder`.
- ACE3: medical, ballistics, interaction, missile guidance, frag.
- ACRE2: radios.
- [arma-rs](../sources/arma-rs.md): the Rust framework behind the UKSF extension `uksf_x64.dll` and `uksf_x64.so`, which bridges SQF to the UKSF API over HTTP. Limits: [arma-callextension-size-limits](../concepts/arma-callextension-size-limits.md).
- BI Community Wiki (`community.bistudio.com/wiki`, category `Arma_3:_Scripting_Commands`): the SQF reference. Each command page shows argument and effect locality. Scripted fetch gets HTTP 403 and a Cloudflare check; use a real browser and wait for the check to clear.

## Source conventions (`uksf/modpack`)

- `MAINPREFIX` is `u` and `PREFIX` is `uksf`, so an addon path is `\u\uksf\addons\<component>\`.
- Addon layout: `$PBOPREFIX$`, `script_component.hpp`, `config.cpp`, `CfgEventHandlers.hpp`, `XEH_preStart.sqf`, `XEH_preInit.sqf`, `XEH_postInit.sqf`, `XEH_PREP.hpp`, `initSettings.sqf`, `functions/fnc_*.sqf`, `data/`.
- Load chain: `loadorder`, then `main`, then `common`, then feature addons.
- Build modes `development`, `rc`, and `release` come from `addons/main/script_configuration.hpp`.

| Macro | Expands to |
|---|---|
| `ADDON` | `uksf_<component>` |
| `GVAR(name)` | `uksf_<component>_name` |
| `QGVAR(name)` | the quoted form |
| `EGVAR(other,name)` | `uksf_<other>_name` |
| `FUNC(name)` | `uksf_<component>_fnc_name` |
| `PREP(name)` | compiles `functions/fnc_name.sqf` |

`hemtt check` lints, among others: `!(a isEqualTo b)` (use `isNotEqualTo`), `vehicle _x == _x` (use `isNull objectParent _x`), tabs, BOM, and unbalanced brackets.

## Which page answers which question

| Question | Page |
|---|---|
| How does an SQF command really behave? Style rules? | [sqf-command-behaviour](../concepts/sqf-command-behaviour.md) |
| Where must this code run? Headless clients, groups, waypoints? | [arma-locality-and-headless-clients](../concepts/arma-locality-and-headless-clients.md) |
| Why does my config patch break in game? Eden modules, XEH patches, faction checks? | [arma-config-patching](../concepts/arma-config-patching.md) |
| Which CBA setting value wins? Why does a test run show the default? | [cba-settings](../concepts/cba-settings.md) |
| Missile guidance, fuzes, sensors, IFF | [ace-missile-guidance-and-sensors](../concepts/ace-missile-guidance-and-sensors.md) |
| Damage events, explosive falloff, frag, backblast | [arma-damage-and-fragmentation](../concepts/arma-damage-and-fragmentation.md) |
| Which handler sees a shot, and with which shooter? | [ace-fired-event-routing](../concepts/ace-fired-event-routing.md) |
| Sound config and runtime audio | [arma-sound-and-runtime-audio](../concepts/arma-sound-and-runtime-audio.md) |
| Launch a test client or a test mission | [arma-test-launch-and-missions](../concepts/arma-test-launch-and-missions.md) |
| Patch a third-party PBO, edit a model, sign | [arma-pbo-models-and-dependency-patching](../concepts/arma-pbo-models-and-dependency-patching.md) |
| Workshop downloads fail and retry forever | [steamcmd-workshop-download-failure-mode](steamcmd-workshop-download-failure-mode.md) |
| Review an SQF or config change | [sqf-code-review-criteria](../concepts/sqf-code-review-criteria.md) |
| Where to put missile guidance config | [ace-missileguidance-route2-in-place-patch](../decisions/ace-missileguidance-route2-in-place-patch.md) |
