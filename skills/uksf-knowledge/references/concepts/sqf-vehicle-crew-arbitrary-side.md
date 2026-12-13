---
title: "Spawning a vehicle with crew on an arbitrary side"
summary: "`createVehicleCrew _vehicle` spawns crew using the vehicle config's `crew =` classname, which forces the crew to that classname's faction/side. To put the vehicle on a chosen side, follow with `(crew _vehicle) joinSilent _sideGroup`."
---

# Spawning a vehicle with crew on an arbitrary side

**Problem**: `createVehicleCrew _vehicle` spawns AI using the vehicle config's `crew =` entry. That classname dictates side. So a CSAT BTR spawned via `createVehicleCrew` always has CSAT crew, regardless of what side you want it on.

**Fix**: spawn the crew, then transfer them to a side-correct group via `joinSilent`.

## Pattern

```sqf
private _vehicle = createVehicle [_class, _position, [], 0, "NONE"];
createVehicleCrew _vehicle;
private _crewGroup = createGroup [_side, true];   // [_side, true] = auto-delete when empty

// Both can fail — null commander = no crew config = bail
if (isNull _crewGroup || isNull (effectiveCommander _vehicle)) exitWith {
    if !(isNull _crewGroup) then { deleteGroup _crewGroup; };
    deleteVehicle _vehicle;
};

(crew _vehicle) joinSilent _crewGroup;

// Defensive: joinSilent can leave group empty if crew array was empty
if ((units _crewGroup) isEqualTo []) exitWith {
    deleteGroup _crewGroup;
    deleteVehicle _vehicle;
};
```

`side _unit` follows `side group _unit` for AI, so after `joinSilent` the crew effectively belong to `_side`. Verify against third-party engagement before committing in production.

## Alternative (more control)

If you need crew classnames divorced from the vehicle config (e.g. specific uniforms, equipment), spawn each seat manually:

```sqf
private _crewGroup = createGroup [_side, true];
{
    private _unit = _crewGroup createUnit [_crewClass, [0,0,1000], [], 0, "NONE"];
    _unit moveInAny _vehicle;  // or moveInDriver/Gunner/Commander/Turret
} forEach [_driverClass, _gunnerClass, _commanderClass];
```

Pro: full control. Con: have to enumerate seats and match per-vehicle slot layout.

## Pitfalls

- `createVehicleCrew` is a no-op if the vehicle config has no `crew =` entry. Always check `isNull (effectiveCommander _vehicle)` after.
- `joinSilent`'s old (source) group becomes empty and is auto-removed (per wiki: "the first group will be NULL-group afterward"). No leak from the original generated group.
- `deleteWhenEmpty` flag on the destination group avoids leaks if the group later becomes empty via attrition. See [sqf-deletegroup-locality](sqf-deletegroup-locality.md).
- Cargo passengers in the same group as crew is fine; in a separate group only if you want them to disembark and act independently.

## Where used

- UKSF modpack `addons/vehiclepatrols/fnc_spawnPatrol.sqf` — pattern adopted 2026-04-23 (PR #1187). Originally tried `group (effectiveCommander _vehicle)` which only returns the config-side group.
