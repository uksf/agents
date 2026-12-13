---
title: "ArmaRadio"
summary: "BrettMayson/ArmaRadio injects positional audio into Arma 3 via its own OpenAL device (not TeamSpeak, not the engine) — a reference for streaming arbitrary audio in-game."
---
# ArmaRadio

`github.com/BrettMayson/ArmaRadio` (v0.9.1; C++/Rust/Pawn/SQF; **no README** — read the source). An Arma 3 mod that plays streamed audio (e.g. internet radio) **positionally** in-game.

**Mechanism — its own OpenAL device, independent of TeamSpeak and the engine:**
- A **client-side Rust extension** (`arma-rs`) opens an OpenAL device via the `alto` crate (the OpenAL32.dll is embedded with `rust-embed` and extracted at runtime). Output mixes at the OS audio level, parallel to game audio and any TeamSpeak/ACRE audio. It does **not** touch ACRE, and does **not** use `playSound3D`.
- SQF `source:new [id, url, gain]` → the extension **fetches the audio from a URL itself** (`reqwest`), decodes MP3 frames (`simplemad`), and queues them into an OpenAL **streaming source** (plays once ~75 buffers are queued).
- Per-frame `source:pos [id, x, y, z]` updates position; the **listener is kept at origin** and sources are positioned **relative to the player** (`set_soft_spatialization`, exponential distance model, doppler 0.2). A heartbeat watchdog tears down sources if Arma crashes.

**Why it's a reference for runtime audio injection:** the OpenAL-per-source model transfers directly to playing on-demand TTS clips at an NPC's position. For a *complete* clip (not a continuous stream) you drop the streaming pre-roll: decode bytes → one buffer → set position → play once → clean up. Swap MP3 decode for Opus/WAV. Key source files: `src/audio.rs`, `src/listener.rs`, `src/source.rs`.

Used as inspiration (not forked) for the UKSF live-NPC-speech playback layer.
