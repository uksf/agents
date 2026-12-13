---
title: "arma3-sound-paths-need-ogg-extension"
summary: "Arma 3 sound paths without an extension resolve to .wss. An .ogg file needs the .ogg suffix in CfgSounds and CfgSoundShaders, or say3D returns objNull and the RPT logs a .wss not-found error."
---

# Arma 3 sound paths need the .ogg extension

Vanilla configs omit the extension because their samples are `.wss`. A mod that ships `.ogg` files must write the extension in `CfgSounds >> sound[]` and `CfgSoundShaders >> samples[]`. Without it the engine looks for `<path>.wss`.

Observed on 2026-10-22 with the Typhoon reheat kick (uksf_air commit `50804ed`):

- `say3D` returned `objNull`, and the RPT logged `Sound: Error: File: u\uksf_air\addons\typhoon\data\sounds\kick_ext.wss not found !!!`.
- After the fix, `say3D` returned a live `#soundonvehicle` object, which `allMissionObjects "#soundonvehicle"` lists while the sound plays and drops when it ends.
- The CfgSounds error is logged even under `-noSound`. A missing CfgSoundShaders sample logged nothing under `-noSound`, so the RPT cannot prove a sound-set layer loads. The modpack client harness (`dev_harness/client/run.js`) always passes `-noSound`.

Related: [arma3-engine-sound-is-config-bound](arma3-engine-sound-is-config-bound.md).
