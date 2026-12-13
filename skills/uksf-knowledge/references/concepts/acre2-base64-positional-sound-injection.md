---
title: "ACRE2 base64 positional sound injection"
summary: "ACRE2's TeamSpeak plugin can play an arbitrary base64 WAV at a world position via its X3DAudio pipeline — runtime audio injection with no engine config."
---
# ACRE2 base64 positional sound injection

ACRE2's TeamSpeak plugin already contains a runtime audio-injection path that bypasses Arma's engine sound entirely:

- SQF `fnc_loadSound` chunks a **base64 WAV** over the named pipe to the plugin (`loadSound` RPC), which decodes and buffers it.
- SQF `fnc_playSound` triggers `playLoadedSound` at a **world position** (`isWorld` flag); the plugin spatialises it with **X3DAudio** — the same positional pipeline as radio voice (distance attenuation, panning).

It was built for radio clicks/beeps (`CfgAcreSounds`) but the audio source is **agnostic** — any WAV works. So you can inject TTS or arbitrary audio **positionally into the in-game voice mix at runtime**. Caveat: the WAV bytes must reach each client (ACRE loads per-client), so the server must distribute them.

File anchors (point-in-time, ACRE2 source, 2026-06-04 — verify before relying): `extensions/src/ACRE2Core/loadSound.h`, `playSound.h`; `addons/sys_sounds/fnc_loadSound.sqf`, `fnc_playSound.sqf`; RPCs registered in `Engine.cpp`.

Contrast with [engine sound being config-bound](arma3-engine-sound-is-config-bound.md).
