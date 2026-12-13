---
title: "immersion-fired-rewrite-effects"
summary: "Modpack Immersion rewrote CBA fired _this#0 to the gunner from 2020-03-20 to 0e82f066 (2026-12-04) on player clients; the fix changed ACE routing, AB on vehicle guns, ACE FCS, Hellfire profiles, SACLOS, guidance isPlayer branch, Apache M230 FCS."
---
# Effects of the Immersion fired-argument rewrite and its removal

From modpack commit `46ce1058` (2020-03-20) until `0e82f066` (2026-12-04, release 5.23.19), `uksf_immersion_fnc_fired` ran `_this set [0, _shooter]` with `_shooter = (getShotParents _projectile)#1`. CBA XEH passes one shared `_this` array to every class handler in an object's `cba_xeh_fired` chain, so every handler after Immersion saw the gunner unit instead of the vehicle. Immersion registers only where `hasInterface`, so the server and headless clients were always correct.

## Engine handlers were not affected, because of order

Scripted `addEventHandler ["Fired"]` handlers share one array with each other and with the CBA XEH chain. A client probe on 2026-12-06 set argument 10 in one engine handler, and every later engine handler and the XEH class handler saw it. All scripted engine handlers ran before the XEH chain, including one added after the class handler. So the Immersion rewrite, which runs inside the XEH chain, never reached them.

## Who ran after Immersion

Immersion is registered at preInit on `AllVehicles`. CBA builds a new object's chain from the most derived class up, so handlers on subclasses run before it and handlers on `All` run after it. A handler that `CBA_fnc_addClassEventHandler` adds after an object exists is appended at the end of that object's chain. A runtime dump on 5.23.19 (Dev build) shows the handlers after Immersion: ASBE tracer (projectile only), the uksf_zeus projectile debug toggle (reads only `side`), `ace_common_fnc_firedEH`, and `ace_missileguidance_fnc_onFired`. Every 3CB, TBD, CUP and uksf config handler sits on a subclass and runs before Immersion.

No other loaded function changes the shared fired array. `cba_fnc_weaponEvents` and `ace_artillerytables_fnc_firedEH` change only their own wait arguments. `ace_medical_status_fnc_handleKilled` changes the shared `Killed` array by design.

## Behaviour that changed with the fix (5.23.19)

- uksf_air Apache `fcsFired` and `gunShake` are registered at postInit. For Apaches that existed at a client's postInit, they ran after Immersion, got the gunner, and exited. They now work on every Apache.
- ACE now raises `ace_firedPlayerVehicle` for player turret shots (client check: Apache gunner M230, static GMG). Before, it raised `ace_firedPlayer`.
- ACE Advanced Ballistics listens on on-foot events only, so it simulated player-fired vehicle bullets before and does not now. Turret weapons now get ACE wind deflection (`ace_winddeflection_vehicleEnabled = true`). Driver-seat weapons get neither.
- ACE FCS listens only on the vehicle events, so it never ran for player gunners under the rewrite. It now runs on vehicles with `ace_fcs_Enabled`.
- ACE scopes applied the player's rifle zeroing to vehicle rounds: a seated gunner's `currentWeapon` is his rifle at weapon index 0 (client check). That no longer happens.
- ACE missile guidance reads `attackProfile`, `target`, `lockMode` and `navigationType` from the shooter. The keybind and the Hellfire action store them on the vehicle, so Hellfire and DAGR profile choices were ignored and now apply. Copperhead settings are found. MCLOS and Dragon work from vehicles. SACLOS picks its direction mode from the vehicle; before, `player weaponDirection` of the turret weapon returned `[0,0,0]` (client check). Laser code and seeker type were not affected.
- ACE missile guidance chose its player or AI target branch with `isPlayer _shooter`. With the vehicle as shooter, `isPlayer` follows the commander: false for a player gunner with an AI pilot, true for an AI gunner under a player pilot (client check). ACE fork commit `6d8183375` uses the Fired gunner (argument 7) instead; test `dev_harness/client/tests/missileguidance-gunner-branch.sqf` in modpack.
- Driver-seat weapons (jet gun, SPEAR, Paveway) raise `ace_firedNonPlayerVehicle`, because ACE `fnc_firedEH` loops `allTurrets [_unit, true]`, which skips `[-1]`. Upstream ACE does the same. UKSF statistics dropped these shots until modpack `8a6d078d`.
- ACE resolves the gunner as the first turret that holds the weapon. In the fleet only safe and flare-launcher weapons appear in two turrets, so this has no effect today.
- `ace_overpressure` was reconciled in the ACE fork commit `013b3aa5b`.

## No change

ACE goggles, overheating, frag spall (disabled), hitreactions weapon drop (chance 0), throw handlers, uksf_air threatwarning (listens to all four player and non-player events), aicountermortar (server only), L119 and the 3CB vehicle handlers. ACE recoil did run for vehicle shots before [unverified effect]. ACE medical_ai has a minor change: a client-local AI vehicle gunner's fire no longer sets `lastFired`.

## Follow-up fixes 2026-12-06

- ACE fork 165879ebb: `fnc_firedEH` now checks driver-seat weapons after the turret loop, so a player pilot's own weapons raise `ace_firedPlayerVehicle` (wind deflection, frag, overpressure and backblast, NVG flash). Test: modpack `dev_harness/client/tests/ace-pilot-seat-routing.sqf`. A pilot takes self-backblast only when cockpit attenuation is above 0.8 (Typhoon, F-35, C-130, A400M, Reaper 1; AH-6 0.9; Apache 0.1; UH-60, MH-60, Merlin, Dauphin 0.3) and a surface reflects within about 5 m.
- CRV7 ringing in the Apache: the fork's `fnc_getAmmoLoudness` read `ACE_hearing_caliber` without inheritance, so CRV7 subclasses fell back to 600 or 200 mm loudness (4 guided CRV7s fully deafened a gunner), and on the base classes `exitWith` inside the switch returned a Bool (`Error ^: Type Bool`). Fixed in ACE d1743ca79 (`case (isNumber ...)`) and uksf_air 3ca882e (caliber on `rksla3_ammo_crv7_M151`). Test: `dev_harness/client/tests/hearing-crv7-loudness.sqf`.
- Gotcha: the visual-client runner exits 0 when a test case fails. Read the `summary failures=` line.
- Hellfire L lock diamond from the CPG seat: appears in single player with and without the Apache `lockTarget` lase handler. The player-pilot (remote vehicle) case is untested.

## Apache M230 lase is range only (2026-12-06)

- uksf_air 76e1d88: T stores range only, measured along the gunner camera. Rounds aim where the camera points (`positionCameraToWorld [0,0,1]` minus `[0,0,0]`), at that range. The old fixed-point aim inside a 2 degree cone made rounds stick to the lased point. Bore aim is used only when the gunner is not in the gunner sight or is AI.
- Gotcha: `getCameraViewDirection player` returns the head direction, not the TADS optic.
- The M230 inherited CUP `GunParticles >> SecondEffect` on `machinegun_eject_pos`, which the Apache model lacks, so a second casing spawned at the model centre. The fix redefines `GunParticles` without it.
- Test: modpack `dev_harness/client/tests/apache-m230-range-only.sqf`. Its slewing case is the only case that tells camera aim from bore aim.
- Unexplained: about 3 of 8 M230 rounds at 150 m altitude and 1 km land 1.3 to 2 km long, on Dev and on the fix. Ricochet is suspected but not verified.
