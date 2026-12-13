---
title: "ace-fired-event-skips-driver-turret"
summary: "ACE ace_common_fnc_firedEH skips turret [-1], so jet pilot weapons raise ace_firedNonPlayerVehicle; UKSF stats handler must admit player-driven vehicles or Typhoon shots vanish."
---
# ACE fired events skip the driver turret

ACE `ace_common_fnc_firedEH` finds the gunner of a vehicle shot by looping `allTurrets [_unit, true]`. That list leaves out the driver turret `[-1]`. The fallback to `effectiveCommander` runs only when `isManualFire` is true. So a weapon on turret `[-1]`, such as a single-seat jet's gun, SPEAR or Paveway, raises `ace_firedNonPlayerVehicle` even when a player flies the jet.

## Effect on UKSF mission stats

- `modpack:addons/statistics/functions/fnc_providerShots.sqf` listens to `ace_firedPlayer`, `ace_firedPlayerVehicle` and `ace_firedNonPlayerVehicle`. Until commit `8a6d078d` (2026-12-05), the non-player handler admitted only UAVs.
- Before modpack `0e82f066` (2026-12-04), the Immersion fired handler rewrote `_this select 0` to the gunner. ACE then saw an on-foot shot and raised `ace_firedPlayer`, which hid the gap.
- Release 5.23.19 shipped the Immersion fix without a stats change, so pilot-gun shots went unrecorded while their kills still logged with an empty weapon and ammo.
- Fix `8a6d078d`: the non-player handler also runs when `isPlayer driver _unit`. `fnc_creditedShooter` credits the seat that owns the weapon and returns objNull for an AI seat.

## Check

`modpack:dev_harness/client/tests/statistics-seat-shots.sqf` runs in the visual client (`node dev_harness/client/run.js <test> --mods dev`). It fires a Typhoon pilot gun, an Apache gunner gun, and an AI gunner under a player pilot, and checks the recorded shot count and credited uid.

## Sign in recorded stats

Kills with an empty weapon and no shots recorded in the same window point to this gap or a similar untracked fire path.
