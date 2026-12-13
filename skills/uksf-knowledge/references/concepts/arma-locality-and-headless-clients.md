---
title: "Arma locality, groups, and headless clients"
summary: "Where SQF must run when ACE moves AI to a headless client: spawn on the HC via headlessEvent, gate group code on local _group not isServer, createGroup [side, true] instead of deleteGroup, gate waypoint OnActivation, keep transport groups on the server."
---
# Arma locality, groups, and headless clients

ACE `ace_headless` moves AI groups from the server to a headless client (HC) during a mission. Code that assumes the server owns every AI then fails without an error. This page gives the rules. Each command's locality is on its BI wiki page: "Argument Local" means the object must be local to the machine that runs the command, and "Effect Local" means only that machine sees the result.

## Rules at a glance

1. Spawn AI on the HC through `EFUNC(common,headlessEvent)`. Do not add an `isServer` guard to the spawn handler.
2. Gate code that changes a group's waypoints, members, or lifecycle on `local _group`, not `isServer`.
3. Create AI groups with `createGroup [_side, true]` so that the engine deletes them when empty. Do not depend on `deleteGroup` from another machine.
4. Put `if !(local group this) exitWith {};` first in every waypoint OnActivation string.
5. Keep every group that takes part in transport (mount, dismount, carrier crew) on the server for its whole life with `acex_headless_blacklist`.
6. Keep `isServer` for authority: database writes, persistent state, scoring, and work that must run once.

## Spawning on a headless client is valid

The machine that creates an object owns it, and the engine replicates it to every machine. `createVehicle` and `createVehicleCrew` on an HC give networked objects. Running spawns on the HC is the reason to have an HC: it takes CPU load off the server.

```sqf
[QEGVAR(someMod,spawnThing), [_position, _type]] call EFUNC(common,headlessEvent);

[QEGVAR(someMod,spawnThing), {
    params ["_position", "_type"];
    private _vehicle = createVehicle [_type, _position, [], 0, "NONE"];
    createVehicleCrew _vehicle;
}] call CBA_fnc_addEventHandler;
```

`headlessEvent` falls back to the server when no HC is connected, so the handler must work on either. When an HC disconnects, its objects move to the server. The UKSF airthreat component had a wrong server-only guard on its spawn handler until 2026-03-24.

## Gate group code on group locality

An `isServer` gate fails in two ways. When the group is on an HC, local-argument commands such as `deleteGroup` silently do nothing. When the group is on the server today, the code breaks the day a mission enables HC transfer.

```sqf
if (isNull _group) exitWith {};
if !(local _group) exitWith {};
```

Put the gate after null guards, so cleanup that must run everywhere still runs, and before the first group command. `local` on a null group is false. A group's locality changes during a mission (HC transfer, HC disconnect), so do not cache it. UKSF `vehiclepatrols` changed from `isServer` to `local _crewGroup` in April 2026 (PR #1187).

## Let the engine delete empty groups

`deleteGroup` takes a local group. Called on another machine it does nothing and the group leaks, one per call, for the rest of the mission. `createGroup _side` makes a group that is not deleted when empty. `createGroup [_side, true]` (1.68 and later) sets delete-when-empty: the engine removes the group within about a minute after its last unit dies, is deleted, or leaves. `deleteVehicleCrew` and `deleteVehicle` have global effect, so cleanup can run anywhere:

```sqf
private _crewGroup = createGroup [_side, true];
// later, on any machine
deleteVehicleCrew _vehicle;
deleteVehicle _vehicle;
```

`deleteGroupWhenEmpty` sets the same flag on a group you did not create. The wiki states that deleting every unit of a group does not delete the group by itself. The delay of up to a minute is fine for cleanup but not for a loop that reuses groups quickly.

## Waypoint OnActivation runs on every machine

BI wiki `setWaypointStatements`: "The Condition code is evaluated on the group owner's machine. ... The OnActivation code is executed globally, a.k.a on every client!" Setting the statements on one machine does not limit activation to that machine. Without a gate, every client, HC, and the server run the block, which gives duplicate spawns and double deletes.

```sqf
_waypoint setWaypointStatements [
    "true",
    format ["if !(local group this) exitWith {}; [vehicle this, group this, %1] call %2;", _arg, QFUNC(handler)]
];
```

In a waypoint statement, `this` is the group leader, so `group this` is the group. The wiki page has no locality icons for this command, so trust its prose. Also gate inside the called function, to protect other callers.

## Crew a vehicle on a chosen side

`createVehicleCrew` uses the vehicle config's `crew` class, which sets the side. To put the crew on another side, move them to a group of that side:

```sqf
private _vehicle = createVehicle [_class, _position, [], 0, "NONE"];
createVehicleCrew _vehicle;
private _crewGroup = createGroup [_side, true];
if (isNull _crewGroup || isNull (effectiveCommander _vehicle)) exitWith {
    if !(isNull _crewGroup) then { deleteGroup _crewGroup; };
    deleteVehicle _vehicle;
};
(crew _vehicle) joinSilent _crewGroup;
if ((units _crewGroup) isEqualTo []) exitWith { deleteGroup _crewGroup; deleteVehicle _vehicle; };
```

`createVehicleCrew` does nothing when the config has no `crew`, so check `effectiveCommander`. The source group of `joinSilent` becomes empty and is removed. `group (effectiveCommander _vehicle)` returns the config-side group and does not help. For crew classes that differ from the config, create each unit in `_crewGroup` and use `moveInDriver`, `moveInGunner`, `moveInTurret`, or `moveInAny`. Used by UKSF `vehiclepatrols` (`fnc_spawnPatrol.sqf`).

## Server-driven mounting fails on HC-owned AI

Measured on an isolated dedicated server with a real HC, 27 October 2026:

- `moveInCargo`, `unassignVehicle`, `doGetOut`, `action ["GetOut"]`, `forceSpeed`, `land`, and `flyInHeight` take a local argument. Run on the server against HC-owned units, they do nothing. Pickups mounted 0 of N units in 4 of 4 trials. `moveOut` takes a global argument and works from the server.
- `setGroupOwner 2` changes `groupOwner` first. Unit locality follows later. A unit seated while its locality changes is pushed out. A mount made as soon as every unit reported `local` still mounted 1 of 2 units in 2 trials. A 3 s wait after all units were local fixed this in 3 of 3 trials.
- A passenger group detached on the server and then moved to the HC by an ACE rebalance boarded its old carrier again on the HC (6 of 7 and 1 of 1 units). `leaveVehicle` on the server before the move did not prevent it. A guard that rejected "units in a vehicle with foreign crew" then retried 23,000 times for one pair in a 2-hour soak.

What works: set `acex_headless_blacklist` to true on every transport group (ACE `fnc_transferGroups` skips a blacklisted group, unit, or vehicle) and keep it set after the group dismounts. If such a group is already on the HC, move it with `setGroupOwner 2`, wait until every unit is local plus a settle time, then seat units. Remote-executing each command to the current owner works badly: ownership can change while the command is in flight, and an asynchronous mount races with detach and seat reservations.

## Superseded pages

This page replaces: arma-headless-client-spawning, arma-hc-transfer-breaks-server-vehicle-control, sqf-deletegroup-locality, sqf-group-locality-vs-isserver-gate, sqf-setwaypointstatements-onactivation-global, sqf-vehicle-crew-arbitrary-side.
