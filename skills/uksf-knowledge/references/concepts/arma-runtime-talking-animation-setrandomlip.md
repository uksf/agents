---
title: "Arma runtime talking animation via setRandomLip"
summary: "For audio created at runtime (no .lip file), make a unit's mouth move with setRandomLip true/false — the same mechanism ACRE uses for remote speakers. Pair with doWatch for a head-turn."
---
# Arma runtime talking animation via setRandomLip

Arma's per-syllable lip-sync needs a pre-baked `.lip` file alongside the sound, which **cannot** be generated for audio synthesised at runtime (TTS, streamed clips). The practical substitute for "this unit is talking" is **`setRandomLip`**:

```sqf
_unit setRandomLip true;   // mouth moves continuously, as if talking
// ... clip plays ...
_unit setRandomLip false;  // stop
```

This is exactly how **ACRE2** animates a remote speaker's mouth — `acre2/addons/sys_core/fnc_remoteStartSpeaking.sqf` sets `_unit setRandomLip true` (and `fnc_remoteStopSpeaking.sqf` sets it `false`). No gesture, no `.lip`, no `playMove`.

## Locality (the part that bites in MP)
- **`setRandomLip`** — Argument **Global** / Effect **Local**. The lip motion is only visible on the machine that runs it, so run it on **every client that should see the unit talk** (e.g. each nearby client that's playing the audio). ACRE does precisely this: `remoteStartSpeaking` runs per-client, so each viewer sets the lip locally and everyone sees it. It does **not** require the unit to be local.
- **Head-turn `doWatch`** (the natural companion — "look at who's addressing me") — Argument **Local** / Effect **Global**. It must run **where the unit is local**, which for an AI offloaded to a **headless client** is the HC, *not* the server. Route it with `[evt, [unit, target], unit] call CBA_fnc_targetEvent` (an OBJECT target makes CBA execute on the unit's owner); the global effect then shows on all clients. `unit doWatch objNull` stops watching.
- `playGesture` is non-functional per the BI wiki — use `switchGesture` (2.18+) if you ever need an upper-body gesture, but for talking, `setRandomLip` is the right tool.

## Why this matters
Any system that plays runtime-generated speech on a unit (NPC dialogue, TTS, radio-inject) gets a convincing "talking" read for free with `setRandomLip`, sidestepping the `.lip` limitation. UKSF uses it for NPC speech.
