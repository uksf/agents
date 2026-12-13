---
title: "Arma sound config and runtime audio"
summary: "Engine sound plays only files packed and shipped in advance (say3D needs CfgSounds, playSound3D needs an existing file); .ogg paths need the extension or the engine looks for .wss; runtime audio goes through ACRE2 base64 injection or a client OpenAL extension; setRandomLip animates speech."
---
# Arma sound config and runtime audio

## Engine sound plays only files shipped in advance

- `say3D` needs a `CfgSounds` class name, so the sound must be in a loaded addon's config.
- `playSound3D` plays a file name that already exists on each machine: an addon sound file or a file in the mission PBO (BI wiki, checked 2026-06-04).

The engine has no command that plays audio bytes made during the mission. A WAV made on the server (for example TTS) cannot play through the engine on clients unless every client already has the file, and `say3D` also needs a config class, which means a rebuild. Runtime audio must go around the engine: through ACRE2 (below) or through a client-side OpenAL extension such as [ArmaRadio](../entities/armaradio.md).

## Write the `.ogg` extension in sound paths

A sound path without an extension resolves to `.wss`, because vanilla samples are `.wss`. A mod that ships `.ogg` files must write `.ogg` in `CfgSounds >> sound[]` and `CfgSoundShaders >> samples[]`. Observed 2026-10-22 on the Typhoon reheat sound (uksf_air `50804ed`): `say3D` returned `objNull` and the RPT logged `Sound: Error: File: ...\kick_ext.wss not found !!!`. After the fix `say3D` returned a `#soundonvehicle` object, which `allMissionObjects "#soundonvehicle"` lists while it plays.

Test note: the CfgSounds error is logged even under `-noSound`, but a missing CfgSoundShaders sample logs nothing under `-noSound`. The modpack visual client always passes `-noSound`, so its RPT cannot prove that a sound-set layer loads.

## ACRE2 can play a base64 WAV at a world position

The ACRE2 TeamSpeak plugin already has a runtime injection path:

- SQF `fnc_loadSound` (`addons/sys_sounds`) sends a base64 WAV in chunks over the named pipe (`loadSound` RPC). The plugin decodes and buffers it.
- SQF `fnc_playSound` triggers `playLoadedSound` at a world position (`isWorld` flag). The plugin places it with X3DAudio, the same pipeline as radio voice (distance attenuation, panning).

It was built for radio clicks (`CfgAcreSounds`), but any WAV works. ACRE loads per client, so the WAV bytes must reach every client that should hear it. File anchors in ACRE2 source (2026-06-04, check before you rely on them): `extensions/src/ACRE2Core/loadSound.h`, `playSound.h`, RPCs registered in `Engine.cpp`.

## Animate a talking unit with `setRandomLip`

Per-syllable lip sync needs a `.lip` file made in advance, which runtime audio does not have. Use `_unit setRandomLip true` while the clip plays and `false` after it. ACRE2 does the same for remote speakers (`sys_core/fnc_remoteStartSpeaking.sqf`, `fnc_remoteStopSpeaking.sqf`). UKSF uses it for NPC speech.

- `setRandomLip` takes a global argument and has a local effect. Run it on every client that should see the unit talk. The unit does not need to be local.
- `doWatch` (turn the head to a speaker) takes a local argument and has a global effect. Run it where the unit is local, which is the headless client for offloaded AI. Use `[event, [unit, target], unit] call CBA_fnc_targetEvent`; an object target runs the event on the unit's owner. `unit doWatch objNull` stops it.
- `playGesture` does not work, per the BI wiki. Use `switchGesture` (2.18 and later) for upper-body gestures.

For short floating text above a unit (an emote), see [bi-wiki-drawicon3d](../sources/bi-wiki-drawicon3d.md).

## Superseded pages

This page replaces: arma3-engine-sound-is-config-bound, arma3-sound-paths-need-ogg-extension, acre2-base64-positional-sound-injection, arma-runtime-talking-animation-setrandomlip.
