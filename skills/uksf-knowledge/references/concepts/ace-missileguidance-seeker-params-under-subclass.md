---
title: "ACE missileguidance seeker params live under the ace_missileguidance subclass"
summary: "ACE radar/IR seeker tuning keys (minimumSpeedFilter, activeRadarEngageDistance, lockableTypes, defaultSeekerType...) sit in CfgAmmo>>ammo>>ace_missileguidance, not at the ammo root."
---
# ACE missileguidance seeker params live under the `ace_missileguidance` subclass

When reading ACE seeker/guidance tuning from SQF, the keys are **not** at the
`CfgAmmo >> <ammo>` root — they live in the `ace_missileguidance` subclass of the
ammo. ACE's own readers confirm this.

## Canonical reader (ACE)

`ace/addons/missileguidance/functions/fnc_doppler_onFired.sqf`:

```sqf
private _projectileConfig = configOf _projectile;
private _config = _projectileConfig >> "ace_missileguidance";

private _minimumFilterSpeed = [_config >> "minimumSpeedFilter", "NUMBER", 30] call CBA_fnc_getConfigEntry;
private _activeRadarDistance = [_config >> "activeRadarEngageDistance", "NUMBER", 500] call CBA_fnc_getConfigEntry;
private _lockTypes          = [_config >> "lockableTypes", "ARRAY", ["Air","LandVehicle","Ship"]] call CBA_fnc_getConfigEntry;
```

The base values themselves are declared in the guidance-type templates
(`CfgMissileTypesNato.hpp` / `CfgMissileTypesWarsaw.hpp`, e.g. `type_AMRAAM`) which
macro-expand into each ammo's `ace_missileguidance` block. Example: `type_AMRAAM`
has `minimumSpeedFilter = 25;`, `defaultSeekerType = "DopplerRadar";`.

## Correct external read

```sqf
// RIGHT — reads the real value (e.g. 25 for AMRAAM/M_Zephyr)
private _minSpeed = [configOf _missile >> "ace_missileguidance" >> "minimumSpeedFilter", "NUMBER", 30] call CBA_fnc_getConfigEntry;

// WRONG — key absent at ammo root, always returns the 30 fallback
private _minSpeed = [configOf _missile >> "minimumSpeedFilter", "NUMBER", 30] call CBA_fnc_getConfigEntry;
```

## Failure mode

Omitting `>> "ace_missileguidance"` does **not** error — `CBA_fnc_getConfigEntry`
silently returns the default. The bug only surfaces as wrong numbers (every missile
behaves as if its threshold were the fallback), so it survives a clean build and a
casual read. Verified 2026-05-28 via headless dev-run: `configOf _missile >>
"ace_missileguidance" >> "minimumSpeedFilter"` returned 25 for `M_Zephyr`; the
root-level path returned the 30 fallback.

`defaultSeekerType` is also under this subclass — see the RWR/notch classifier which
reads `configFile >> "CfgAmmo" >> _ammo >> "ace_missileguidance" >> "defaultSeekerType"`.

## Moral

For any ACE-guided-missile tuning value, read it from the `ace_missileguidance`
subclass via `configOf _projectile >> "ace_missileguidance" >> <key>`, mirroring
ACE's own readers. Caught while building the F-35 notch helper
(`uksf_air/addons/common/functions/fnc_computeNotchGeometry.sqf`).
