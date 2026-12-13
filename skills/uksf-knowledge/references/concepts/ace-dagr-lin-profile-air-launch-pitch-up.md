---
title: "ACE Dagr LIN attack profile pitches up air-launched rockets"
summary: "ACE missileguidance LIN profile (Dagr default) adds projectile ASL height + 8 m to the aim point beyond 800 m, so helicopter-launched SAL rockets climb, then porpoise and miss. Use DIR."
---

# ACE Dagr LIN attack profile pitches up air-launched rockets

`ace_missileguidance_type_Dagr` defaults to `defaultAttackProfile = "LIN"`. In `fnc_attackProfile_LIN.sqf`, when `(800 + distance flown) / distance to target <= 1`, the aim point is `target + [0, 0, rocketASL + 8]`. The rocket's full height above sea level is added, not its height above the target. A rocket fired from a helicopter at long range therefore aims far above the target and pitches up off the rail. When the ratio passes 1, the branch changes and the aim point drops to the target. The rocket then oscillates down the path and misses.

Fix for air-launched SAL rockets that inherit the Dagr type: set `defaultAttackProfile = "DIR"; attackProfiles[] = {"DIR"};`. Restricting `attackProfiles[]` matters, because `fnc_onFiredGetArgs` uses the shooter's selected profile if that profile is in the list.

Applied to the UKSF Air CRV7 PG (`uksf_air/addons/weapons/ammoSets/rockets.hpp`, commit 1df3786 on branch `crv7-pg-dir`). Related: [ace-missileguidance-seeker-params-under-subclass](ace-missileguidance-seeker-params-under-subclass.md).
