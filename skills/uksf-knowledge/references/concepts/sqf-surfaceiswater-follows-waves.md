---
title: "SQF surfaceIsWater flickers with waves near sea level"
summary: "surfaceIsWater follows the wave surface: terrain within ~0.1 m of sea level reads wet for part of each wave cycle with game time frozen. Water checks that must agree over time need getTerrainHeightASL < -depth instead."
---
# SQF surfaceIsWater flickers with waves near sea level

`surfaceIsWater` tests the current wave surface, not a fixed sea level. A point whose terrain is within about 0.1 m of sea level returns `true` for part of each wave cycle and `false` for the rest, even when `dayTime` does not change.

## Measurement

Dedicated server, `waves = 0.1`, 26 October 2026. Five points on four route legs had terrain heights of +0.08, +0.01, -0.06, -0.05 and -0.11 m ASL. Each was sampled once per second for 30 s, repeated over several minutes. The points read wet for 10 to 20 of every 30 samples. A 30 s sampler saw the leg wet counts change between `[1,2,1,1]` and `[0,0,0,0]` while `dayTime` stayed at 13.918.

## Consequence

Two checks of the same point at different times can disagree. A land route built while the waves were low fails a later check that samples the same leg wet.

## Fix

When two checks must agree over time, test terrain depth instead: `getTerrainHeightASL _pos < -0.3`. Terrain height does not change, so the build and the validation give the same answer.

Keep `surfaceIsWater` where the current visual water state matters, such as placing a boat or deciding whether a unit is swimming now.
