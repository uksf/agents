---
title: "ACE missile guidance, fuzes, and sensors"
summary: "Guided-missile facts for config and SQF work: seeker keys live under CfgAmmo >> ammo >> ace_missileguidance, Dagr LIN pitches up air launches (use DIR), proximityExplosionDistance does nothing so script triggerAmmo, APN beats ZEM, tuning rig and [uksf_aam] telemetry, sensor red needs confirmSensorTarget."
---
# ACE missile guidance, fuzes, and sensors

UKSF guided weapons use ACE `missileguidance` from the UKSF ACE fork (branch `uksfcustom`). Missile config lives mostly in `uksf/air` (`addons/weapons`). Warhead damage and fragmentation are on [arma-damage-and-fragmentation](arma-damage-and-fragmentation.md). The standing decision on where to put guidance config is [ace-missileguidance-route2-in-place-patch](../decisions/ace-missileguidance-route2-in-place-patch.md): patch the existing vanilla or third-party ammo class in place, never a duplicate `uksf_*` ammo class, and never a class on the PROTECTED list in the `uksf/air` `AGENTS.md`.

## Seeker and guidance keys live under `ace_missileguidance`

ACE reads seeker and guidance tuning from the `ace_missileguidance` subclass of the ammo, not from the ammo root. ACE's own reader (`fnc_doppler_onFired.sqf`):

```sqf
private _config = configOf _projectile >> "ace_missileguidance";
private _minimumFilterSpeed = [_config >> "minimumSpeedFilter", "NUMBER", 30] call CBA_fnc_getConfigEntry;
```

The values come from the guidance-type templates (`CfgMissileTypesNato.hpp`, `CfgMissileTypesWarsaw.hpp`, for example `type_AMRAAM` with `minimumSpeedFilter = 25` and `defaultSeekerType = "DopplerRadar"`). A read without `>> "ace_missileguidance"` does not fail: `CBA_fnc_getConfigEntry` returns the fallback, so every missile looks the same. Verified 2026-05-28: the subclass path returned 25 for `M_Zephyr`, the root path returned the 30 fallback. `defaultSeekerType`, `activeRadarEngageDistance`, and `lockableTypes` are in the same subclass.

## Air-launched SAL rockets: use the DIR profile

`ace_missileguidance_type_Dagr` defaults to `defaultAttackProfile = "LIN"`. In `fnc_attackProfile_LIN.sqf`, while `(800 + (_projectilePos distance2D _launchPos)) / (_projectilePos distance2D _seekerTargetPos) <= 1`, the aim point is `target + [0, 0, rocketASL + 8]`. That adds the rocket's full height above sea level, not its height above the target. A rocket fired from a helicopter at long range aims far above the target and climbs off the rail. When the ratio passes 1, the function still adds height in two cases: the rocket is within 15 m of the shooter and under 5 m above ground, or it is below the target and more than 100 m from it. Otherwise the aim point drops to the target. The switch between these aim points makes the rocket oscillate and miss.

For air-launched SAL rockets that inherit the Dagr type, set `defaultAttackProfile = "DIR"; attackProfiles[] = {"DIR"};`. Restricting `attackProfiles[]` matters, because `fnc_onFiredGetArgs` uses the shooter's selected profile when that profile is in the list. Applied to the UKSF CRV7 PG (`uksf/air` `addons/weapons/ammoSets/rockets.hpp`).

## Proximity fuzes must be scripted

`CfgAmmo >> proximityExplosionDistance` (for example 40 on `ammo_Missile_LongRangeAABase`) does nothing. Tested in Arma 3 2.20 with values 5, 40, and 100: no change in detonation against an airborne target. Every detonation matched a closest approach under about 5 m. What detonates a missile:

1. Direct contact. The physics step interpolates collision, so contact happens even when a 0.05 s script sample shows the missile metres away. This is why authors wrongly believe the field works.
2. `fuseDistance` arms the warhead after that flight distance. It arms only. It does not detonate.
3. `timeToLive` ends the flight.
4. Scripted `triggerAmmo`, the only reliable proximity fuze.

The UKSF ACE fork checks proximity at the start of the guidance PFH (`fnc_guidancePFH.sqf`), after the alive and null guard. It calls `fnc_proximityCheck.sqf` and removes the PFH when that returns true. At 1500 m/s closing speed a 0.05 s tick is 75 m, so a check of the current distance alone misses most passes. `fnc_proximityCheck.sqf` works from observed positions:

1. It does nothing before `proximityArmingTime` or when the target is null.
2. It adds the target's bounding-box half-diagonal to `proximityRadius`, so any part of the body inside the radius counts.
3. Backward check: when the distance grew this tick and the closest approach on the segment from the previous tick to now is inside the radius, it moves the missile to the target's current position plus the closest-approach separation, then calls `triggerAmmo`.
4. Forward check: it predicts the next tick from the last displacement plus a smoothed acceleration for missile and target. When the predicted closest approach falls inside the next tick and inside the radius, it first casts a ray through the FIRE LOD, then the GEOM LOD. If the ray hits the target, it leaves the direct hit to the engine. Otherwise it moves the missile to the target's current position plus the predicted closest-approach separation, then calls `triggerAmmo`. The past and predicted sample positions are not used as the detonation point.

The backward result wins over the forward one. Do not replace this with a single-tick solver.

Config, in the ammo's `ace_missileguidance` class: `proximityFuze = 1; proximityRadius = 10; proximityArmingTime = 2;` (seconds after launch). `triggerAmmo` raises the projectile's `Exploded` event, so ACE frag spawns fragments with no extra wiring. With ACE TRACE on, each detonation logs `prox detonation: BACKWARD` or `prox detonation: FORWARD` with the distances, then the frag `frago:` and `total created:` lines.

## Navigation law: AugmentedProportionalNavigation

`ace_missileguidance_type_AMRAAM` defaults to `defaultNavigationType = "ZeroEffortMiss"`. ACE's ZEM is linear and ignores the `_targetAcceleration` it receives. `AugmentedProportionalNavigation` (`fnc_navigationType_augmentedProNav.sqf`) adds target-acceleration feed-forward. UKSF sets it on the Meteor:

```cpp
class ace_missileguidance : ace_missileguidance_type_AMRAAM {
    defaultNavigationType = "AugmentedProportionalNavigation";
    navigationTypes[] = {"AugmentedProportionalNavigation"};
};
```

Measured on the synthetic rig with a target jinking plus or minus 30 degrees and a throttled PFH: over 8 scenarios of 3 runs, mean closest approach fell from 6.1 m (ZEM) to 3.2 m (APN), and kills rose from 1/24 to 3/24. The worst case (10 km, 10 Hz, jink) fell from 8.6 m to 3.0 m. No downside appeared against a straight target.

## Meteor head-on tuning results

Rig: synthetic dedicated server, vanilla jets (`B_Plane_Fighter_01_F` against `O_Plane_Fighter_02_F`), co-altitude head-on, launcher 250 m/s, target 300 m/s, 2, 5, and 10 km, 3 runs each. Changes to `rksla3_ammo_meteor`:

| Field | Was | Now | Why |
|---|---|---|---|
| `maneuvrability` | 0 | 23 | ACE rotation alone could not redirect 1000 m/s of lateral momentum. The largest single fix. |
| `initTime` | 0.5 | 0.1 | 0.5 s of ballistic flight lost the early guidance window and dropped 5 to 10 m. |
| ACE `pitchRate`, `yawRate` | 45 | 60 | More terminal turn authority. |
| ACE `navigationGain` | 4 | 3 | Less hunting at near-zero line-of-sight rate. |
| ACE `proximityArmingTime` | 2 (from `type_AMRAAM`) | 0.5 | Close head-on shots arm in time. |

Mean closest approach at detonation: 2 km 25 to 26 m before, 11.6 m after; 5 km 11 to 26 m before, 6.8 m after; 10 km 4 to 10 m before, 3.9 m after (AIM-120D baseline 5.6 m). The remaining limit is the damage cliff against fast jets: under 2 m kills, 2 to 5 m gives 0.3 to 0.6 damage, 5 to 15 m gives 0.1 to 0.3 (see [arma-damage-and-fragmentation](arma-damage-and-fragmentation.md)).

A throttle experiment (guidance PFH forced to 10 to 20 Hz, 3 runs per setting) found no worse closest approach against a straight target. The hack was reverted and nothing shipped. The APN measurements above answered the moving-target question instead.

### Rig rules

- Measure the distance when the fuze fires (`detonationCpa`), not a minimum distance sampled by a 0.05 s PFH. The PFH misses the engine's finer collision step.
- `disableAI` does not stop a jet's flight-model trim. Without `setVelocity` each PFH tick the target drifted 528 m sideways in 4 s.
- The forced rig still has about 5 m of lateral spread from ZEM hunting and 5 to 10 m of vertical spread from gravity drop during `initTime`.
- 3 runs per scenario is too few for marginal changes. Use 10 or more.
- The rig used vanilla jets. Check against the UKSF airframes before you claim live parity.

## Live telemetry: `[uksf_aam]` RPT lines

The UKSF ACE fork's `missileguidance/functions/fnc_onFired.sqf` writes two `diag_log` lines per engagement for `rksla3_ammo_meteor` and the `ammo_Missile_AMRAAM_D`, `ammo_Missile_AMRAAM_C`, and `M_Air_AA` families:

```
[uksf_aam] fired t=5.083 ammo=rksla3_ammo_meteor shooter=... target=... range=4474m alt=998m
[uksf_aam] impact t=9.323 ammo=rksla3_ammo_meteor shooter=... target=... cpa=3.3m flightT=4.24s dmg=0.79 killed=false
```

The impact line waits 1 s after the explosion so frag damage has landed. Grep `[uksf_aam]` in server or client RPTs to compare a rig-tuned config with real engagements (jinking, flares, desync), which the rig cannot reproduce.

## Sensors: detected is not hostile

Active radar can detect a contact while `getSensorTargets` reports its relationship as `"unknown"`. The sensor display shows red only for a confirmed hostile, not for every vehicle of an enemy faction. Friendly contacts show green from own-side identity and datalink. `setVehicleReportRemoteTargets true` and `reportRemoteTarget` share contacts. They do not confirm allegiance. Use `target confirmSensorTarget [observerSide, true]` when a script has real evidence that the target is hostile. Sources: [bi-wiki-sensor-target-classification](../sources/bi-wiki-sensor-target-classification.md).

A realistic IFF model separates friendly identification from hostile intent. Automatic IFF makes a valid same-side responder friendly. No reply leaves the contact unknown; it must not reveal the engine side as enemy. Confirm one contact hostile when it does an attributable hostile act: `getSensorThreats` returns `"locked"`, `"marked"`, and `"missile"` threats, and `confirmSensorTarget` then makes that source red for the observer's side. This keeps unknown contacts unknown and avoids perfect beyond-visual-range side identification.

The vehicle properties `radarTarget`, `visualTarget`, `nvTarget`, and `irTarget` describe how other sensors detect that vehicle. They do not change how the vehicle classifies its own contacts.

## Superseded pages

This page replaces: ace-missileguidance-seeker-params-under-subclass, ace-dagr-lin-profile-air-launch-pitch-up, ace-missileguidance-prox-fuze-pattern, arma-proximityexplosiondistance-noop, meteor-config-tuning-head-on, meteor-desync-throttle-reverted, missile-telemetry-tuning-loop, arma-iff-hostile-confirmation-model, arma-sensor-red-contact-requires-hostile-confirmation.
