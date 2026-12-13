---
title: "Fired event routing in CBA XEH and ACE"
summary: "Which handlers see a shot and with which shooter: CBA XEH shares one fired _this array, ACE firedEH picks firedPlayer, firedPlayerVehicle, or firedNonPlayerVehicle from the gunner seat; upstream skips driver turret [-1], the UKSF fork checks it; history of the Immersion rewrite removed in 5.23.19."
---
# Fired event routing in CBA XEH and ACE

Read this before you write or debug a handler for weapon fire, shot statistics, ACE fire control, or guided launches from vehicles.

## How a shot reaches handlers

- CBA XEH passes one shared `_this` array to every class handler in an object's fired chain. A handler that changes `_this` changes it for every handler after it.
- CBA builds a new object's chain from the most derived class upward. Handlers on subclasses run first; handlers on `All` run last. A handler that `CBA_fnc_addClassEventHandler` adds after the object exists goes to the end of that object's chain.
- Scripted `addEventHandler ["Fired", ...]` handlers share one array with each other and with the XEH chain, and all of them run before the XEH chain, even one added after the class handler (client probe, 2026-12-06).
- `ace_common_fnc_firedEH` runs in the XEH chain. For a man it raises `ace_firedPlayer`, `ace_firedPlayerNonLocal`, or `ace_firedNonPlayer`. For a vehicle it finds the gunner as the first turret in `allTurrets [_vehicle, true]` that holds the weapon, then raises `ace_firedPlayerVehicle`, `ace_firedPlayerVehicleNonLocal`, or `ace_firedNonPlayerVehicle`.

## Driver-seat weapons

`allTurrets [_unit, true]` leaves out the driver turret `[-1]`. Upstream ACE therefore finds no gunner for a weapon on `[-1]` (a single-seat jet's gun, SPEAR, Paveway) and raises `ace_firedNonPlayerVehicle` even when a player flies. The fallback to `effectiveCommander` runs only when `isManualFire` is true.

The UKSF ACE fork (commit `165879ebb`, 2026-12-06) checks `weaponsTurret [-1]` after the turret loop and uses `driver _unit`. A player pilot's own weapons now raise `ace_firedPlayerVehicle`, so wind deflection, frag, overpressure, backblast, and NVG flash apply to them. Test: modpack `dev_harness/client/tests/ace-pilot-seat-routing.sqf`. Code that must also run on upstream ACE must still handle driver-seat shots in `ace_firedNonPlayerVehicle`. UKSF statistics (`addons/statistics/functions/fnc_providerShots.sqf`) does this: since modpack `8a6d078d` its non-player handler also runs when `isPlayer driver _unit`, and `fnc_creditedShooter` credits the seat that owns the weapon (objNull for an AI seat). Test: `dev_harness/client/tests/statistics-seat-shots.sqf`.

In recorded statistics, kills with an empty weapon and no shots in the same window point to an untracked fire path like this one.

## ACE consumers and the events they listen to

- ACE Advanced Ballistics listens to on-foot events only. Vehicle bullets get ACE wind deflection instead when `ace_winddeflection_vehicleEnabled` is true.
- ACE FCS listens to the vehicle events and runs on vehicles with `ace_fcs_Enabled`.
- ACE missile guidance reads `attackProfile`, `target`, `lockMode`, and `navigationType` from the shooter. The keybind and the Hellfire action store them on the vehicle. SACLOS takes its direction mode from the vehicle.
- ACE missile guidance chose its player or AI target branch with `isPlayer _shooter`. With the vehicle as shooter, `isPlayer` follows the commander. The UKSF fork (commit `6d8183375`) uses the Fired gunner (argument 7) instead. Test: `dev_harness/client/tests/missileguidance-gunner-branch.sqf`.
- A seated gunner's `currentWeapon` is his rifle, so code that reads the unit's weapon for a vehicle shot gets the wrong weapon.
- In the current fleet only safe and flare-launcher weapons appear in two turrets, so first-turret gunner resolution has no effect.

## History: the Immersion rewrite (2020 to 5.23.19)

From modpack commit `46ce1058` (2020-03-20) to `0e82f066` (2026-12-04, release 5.23.19), `uksf_immersion_fnc_fired` ran `_this set [0, _shooter]` with the gunner from `getShotParents`. It is registered at preInit on `AllVehicles` where `hasInterface`, so on player clients every handler after it in the chain saw the gunner instead of the vehicle. The server and headless clients were not affected. The handlers after it were the ASBE tracer, the uksf_zeus projectile debug toggle, `ace_common_fnc_firedEH`, and `ace_missileguidance_fnc_onFired`. Config handlers from 3CB, TBD, CUP, and UKSF sit on subclasses and ran before it.

Effects of the rewrite, which the fix removed: ACE raised `ace_firedPlayer` for player turret shots, so Advanced Ballistics simulated vehicle bullets, ACE FCS never ran for player gunners, ACE scopes applied the gunner's rifle zeroing to vehicle rounds, Hellfire and DAGR profile choices were ignored, and SACLOS from a turret got `[0,0,0]` from `player weaponDirection`. Apache `fcsFired` and `gunShake` (registered at postInit) exited on Apaches that existed at a client's postInit. ACE recoil may have run for vehicle shots [unverified effect]. A client-local AI gunner's fire no longer sets `lastFired` for ACE medical AI.

Not affected: engine `Fired` handlers, ACE goggles, overheating, hit-reaction weapon drop (chance 0), throw handlers, uksf_air threat warning (listens to all four player and non-player events), server-only handlers, and the 3CB vehicle handlers. `cba_fnc_weaponEvents` and `ace_artillerytables_fnc_firedEH` change only their own arguments. Nothing else loaded changes the shared fired array. ACE `ace_medical_status_fnc_handleKilled` changes the shared `Killed` array by design.

## Related fixes from the same work (2026-12-06)

- ACE hearing: the fork's `fnc_getAmmoLoudness` read `ACE_hearing_caliber` without inheritance, so CRV7 subclasses fell back to 600 or 200 mm loudness and four guided CRV7s deafened a gunner. `exitWith` inside the `switch` also returned a Bool on base classes (`Error ^: Type Bool`). Fixed in ACE `d1743ca79` and uksf_air `3ca882e`. Test: `dev_harness/client/tests/hearing-crv7-loudness.sqf`.
- Apache M230 (uksf_air `76e1d88`): the lase stores range only, measured along the gunner camera, and rounds aim where the camera points (`positionCameraToWorld [0,0,1]` minus `[0,0,0]`). Bore aim applies only when the gunner is AI or not in the sight. `getCameraViewDirection player` returns the head direction, not the optic. The M230 inherited CUP `GunParticles >> SecondEffect` on a memory point the Apache lacks, which spawned a second casing at the model centre; the fix redefines `GunParticles`. Test: `dev_harness/client/tests/apache-m230-range-only.sqf` (its slewing case is the only one that tells camera aim from bore aim). Unexplained: about 3 of 8 rounds at 150 m altitude and 1 km land 1.3 to 2 km long; ricochet is suspected, not verified.
- The visual-client runner exits 0 when a test case fails. Read its `summary failures=` line.

## Superseded pages

This page replaces: ace-fired-event-skips-driver-turret, immersion-fired-rewrite-effects.
