---
title: "ACE overpressure / launcher backblast mechanics"
summary: "\"ACE applies a damage cone from launcher backblast (rear) and cannon"
---
# ACE overpressure / launcher backblast mechanics

Addon `ace/addons/overpressure`. One system covers two hazards: **backblast** out the rear of man-portable launchers and recoilless weapons, and **overpressure** out the front of large cannons. Functions: `getOverPressureValues`, `firedEHBB` (backblast/launchers), `firedEHOP` (overpressure/cannons), `overpressureDamage`, `getDistance`.

## Config keys (per weapon, magazine, or ammo)

- `ace_overpressure_angle` — cone **half-angle**, degrees off the axis.
- `ace_overpressure_range` — reach in metres.
- `ace_overpressure_damage` — **peak** damage at the apex, on the 0-1 body scale.
- `ace_overpressure_offset` — apex offset along the axis (apex sits ~this far behind the muzzle).
- `ace_overpressure_priority` — which config wins (see below).
- `ace_overpressure_backblast` — vehicle-weapon flag: 1 = rear blast.

`getOverPressureValues` reads all four numbers from whichever of `CfgWeapons>>weapon`, `CfgMagazines>>mag`, `CfgAmmo>>ammo` has the **highest priority** (`CBA_fnc_findMax`, ties resolve to the weapon at index 0), then caches per combo. Values are taken wholesale from the winning config, not merged across the three.

## Dispatch

`XEH_postInit` on `ace_firedPlayer`: **on foot** (`isNull objectParent _unit`) always routes to `firedEHBB` (rear backblast). In a vehicle it routes to `firedEHOP` unless the weapon has `ace_overpressure_backblast = 1`. So every hand-held launcher fired on foot produces a rear cone regardless of the `backblast` flag.

## Geometry and damage

Apex = `getPosASL _projectile vectorAdd (_direction * offset)`; for backblast `_direction` is the **reversed** projectile dir (points behind the firer). For each `CAManBase` within `range`: `_angle = acos(axisDist / dist)` off the axis. A man is hit iff `angle < angleMax` **and** `dist < range` **and** `!lineIntersects` (solid objects) **and** `!terrainIntersectASL`.

That set is a **spherical sector** — a cone of half-angle `angleMax` capped by a sphere of radius `range`. In plan view it is a `2*angleMax`-degree pie slice with a **rounded** outer edge (an "ice-cream cone"), not a flat-based traffic cone. A 60 deg half-angle is a 120 deg fan.

Damage = `sqrt(1 - dist/range) * sqrt(1 - angle/angleMax) * peak` — strongest on the axis near the apex, falling to zero at the edge and the far end. Applied via `ace_medical addDamageToUnit` (body, "backblast") or `setDamage`.

`range` is scaled by the CBA setting `ace_overpressure_backblastDistanceCoefficient` / `overpressureDistanceCoefficient` (UKSF runs both at **1**); `0` disables the fired EH entirely.

## Firer self-damage (reflection only)

The firer is only hurt if the blast **reflects**: `firedEHBB` casts `getDistance` backward; if a solid surface (`Static` / `AllVehicles` / terrain) is within `range` behind them **and** `ace_common playerVehAttenuation > 0.8`, they take `sqrt(1-d/range) * sqrt(0.5) * peak`. Terrain reflects only at incidence >= 25 deg; `ace_overpressure_noReflection = 1` on a vehicle skips it. Practical upshot: firing with a wall or vehicle close behind bounces the blast onto you.

## LOS

Solid objects and terrain block the cone; **foliage and smoke are ignored** (`lineIntersects` / `terrainIntersectASL` only see hard surfaces).

## Resolved UKSF launcher values

Snapshot from `config_5.23.11.cpp` (coefficient 1, so ranges are literal metres) — half-angle / range / damage / offset:

- Carl Gustav M4 (`launch_MRAWS_*_F`): 60 / 15 / 0.7 / 1.05
- Javelin (`UK3CB_BAF_Javelin_Slung_Tube`): 60 / 10 / 0.7 / 1 (inherits the generic `Launcher` defaults; no soft-launch config)
- NLAW (`launch_NLAW_F`): 30 / 2 / 0.6 / 1.05 (soft-launch)
- AT4 CS AT + AP (`UK3CB_BAF_AT4_CS_*`): 30 / 1 / 0.2 / 1 (confined-space)
- FIM-92 Stinger (`CUP_launch_FIM92Stinger`): 45 / 15 / 0.3 / 1
- vanilla base `Launcher`: 60 / 10 / 0.7 / 1

Values resolve by walking the config inheritance chain **per property** (a class often sets only some keys and inherits the rest). Documented for players in the "AT Launcher Backblast" field manual (see uksf-website-docs-store).
