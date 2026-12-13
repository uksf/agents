---
title: "ACE missileguidance scripted proximity fuze pattern"
summary: "Sub-tick closest-approach prox-fuze for ACE-guided missiles - relative-velocity dot product gives _tStar within current PFH tick, triggerAmmo if _dMin < proximityRadius. Wire into start of guidance PFH."
---

# ACE missileguidance scripted proximity fuze pattern

`proximityExplosionDistance` doesn't work (see `arma-proximityexplosiondistance-noop.md`). For real missile-class proximity fuzes, script the detonation inside ACE missileguidance's per-frame handler.

## Algorithm — sub-tick closest-approach

PFH samples missile state every `_timestep` (typically 0.05s). At 1500+ m/s relative velocity that's 75+m per sample — naive distance check misses the actual closest moment. Fix: compute the closest-approach time `_tStar` analytically within the tick using relative velocity:

```sqf
private _relPos = (getPosASLVisual _projectile) vectorDiff (getPosASLVisual _target);
private _relVel = (velocity _projectile)         vectorDiff (velocity _target);
private _vSqr   = _relVel vectorDotProduct _relVel;
private _dt     = _timestep max 0.016;

// Stationary case: just check current distance
if (_vSqr <= 0) exitWith {
    if (vectorMagnitude _relPos < _proxRadius) then { triggerAmmo _projectile; true }
    else { false }
};

// Closest approach time within tick window [0, _dt]
private _tStar = -((_relPos vectorDotProduct _relVel) / _vSqr);
if (_tStar <= 0 || _tStar >= _dt) exitWith { false };  // closest approach not in this tick

// Project to closest-approach point and check radius
private _minPos = _relPos vectorAdd (_relVel vectorMultiply _tStar);
if (vectorMagnitude _minPos > _proxRadius) exitWith { false };

triggerAmmo _projectile;
true
```

`_tStar` is the time within `[0, _dt]` at which `|relPos + relVel * t|` is minimised — derivative of squared distance with respect to t, set to zero. The constraint `0 < _tStar < _dt` ensures detonation only fires when closest approach **falls strictly within this tick** (so the next tick will already be opening).

## CfgAmmo fields

```cpp
class ace_missileguidance : ace_missileguidance_type_AMRAAM {
    proximityFuze        = 1;     // 1 = enabled
    proximityRadius      = 10;    // metres
    proximityArmingTime  = 2;     // seconds post-launch before fuze arms
};
```

## Wiring into the guidance PFH

The check belongs at the **start** of `fnc_guidancePFH.sqf`, after the alive/null guard. On `true` return: remove the PFH (projectile is dead, no further guidance work).

```sqf
if (!alive _projectile || isNull _projectile || isNull _shooter) exitWith {
    [_pfID] call CBA_fnc_removePerFrameHandler;
};

private _timestep = diag_deltaTime * accTime;

if ([_args, _timestep] call FUNC(proximityCheck)) exitWith {
    [_pfID] call CBA_fnc_removePerFrameHandler;
};

// ... rest of guidance work
```

The function reads `proximityFuze` from the ammo's `ace_missileguidance` config, gates on `CBA_missionTime - _launchTime >= proximityArmingTime`, and exits silently if the fuze is disabled.

## Frag follow-up

`triggerAmmo` causes the projectile to detonate, which fires the engine's `Exploded` EH on the projectile. ACE frag's Exploded EH (attached during the original Fired EH path) catches this and spawns fragmentation per `ace_frag_classes`. The frag system requires no extra wiring — it works end-to-end once the prox-fuze fires triggerAmmo.

## Validation

Run a fire-meteor-at-target harness with TRACE enabled. Each fire produces:

```
[ACE] (missileguidance) TRACE: ... prox detonation: _dNow=15.7669, _dMin=2.94405, _tStar=0.0102894, _proxRadius=10
[ACE] (frag) TRACE: ... frago: _fragPosASL=[...], _shellType=rksla3_ammo_meteor
[ACE] (frag) TRACE: ... total created: _fragCount=21
```

`_dNow` is the distance at the start of the tick (script-sampled, large), `_dMin` is the analytically-computed sub-tick closest approach (small, inside `_proxRadius`), `_tStar` is the time within the tick.
