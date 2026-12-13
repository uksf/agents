---
title: "Arma 3 engine sound is config-bound"
summary: "Arma's engine sound commands can only play pre-packaged, pre-distributed files — never runtime-generated audio per client."
---
# Arma 3 engine sound is config-bound

The engine sound commands cannot play audio created at runtime:

- `say3D` requires a `CfgSounds` **class name** — a config entry baked into a loaded addon.
- `playSound3D` plays a **filename** that must already exist on each machine: either an addon sound file (`Arma 3: Sound Files`) or a file inside the mission PBO. Verified on the BI wiki, 2026-06-04.

So a WAV generated mid-mission (e.g. TTS produced on the server) **cannot** be played by the engine on clients unless the file is first distributed to every client, and for `say3D` a `CfgSounds` class is also needed — which means a mod/mission rebuild. There is no "play these audio bytes now" engine primitive.

**Implication:** dynamic, per-utterance, per-client audio must bypass the engine. Two viable injection routes:
- through the TeamSpeak/ACRE pipeline as base64 — see [ACRE2 base64 positional sound injection](acre2-base64-positional-sound-injection.md);
- through a custom client-side OpenAL device — see [ArmaRadio](../entities/armaradio.md).

This is the constraint that rules out an engine-only solution for live NPC speech / runtime audio.
