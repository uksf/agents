---
title: "Gate group-touching SQF on group locality, not isServer"
summary: "For SQF that touches a group's waypoints, members, or lifecycle, gate execution on `local _group` rather than `isServer`. Groups can be HC-owned (ACE headless transfers them off the server), and `isServer` will fail open or closed in the wrong direction."
---

# Gate group-touching SQF on group locality, not isServer

**Claim**: Code that operates on a group's waypoints, units, or lifecycle should gate on `local _group` (or `local group this` inside waypoint statements). `isServer` is a frequent default but it's wrong whenever the group might be transferred to a headless client — which ACE headless does routinely.

## The two failure modes

**`isServer` gate, group on HC**:
- Effect-local commands (`deleteGroup`) silently no-op when called on the wrong machine.
- Effect-global commands work, but you may pay a network round-trip + still hit ordering bugs.
- Example: server-gated cleanup tries to `deleteGroup` an HC-local group → group leak ([sqf-deletegroup-locality](sqf-deletegroup-locality.md)).

**`isServer` gate, group on server**:
- Works today, breaks the day someone enables HC transfer for that mission.
- Hidden coupling between gameplay code and infra config.

## Correct pattern

```sqf
// Inside a function:
if !(local _group) exitWith {};

// Inside a waypoint setWaypointStatements activation string:
"if !(local group this) exitWith {}; ..."
```

Place the gate **after** null guards (so cleanup branches that need to run on every machine still execute), and **before** any group-mutating commands.

## What still belongs on isServer

- Database/persistence writes
- Mission scoring / authoritative state
- Anything that needs single-instance execution regardless of who owns what

`local _group` is for code where "the machine that owns this group" is the right home for the work.

## Where used

- UKSF modpack `addons/vehiclepatrols/fnc_handleWaypointCompletion.sqf` — switched from `isServer` to `local _crewGroup` 2026-04-23 after review.
- Activation strings in `fnc_addPatrolWaypoint.sqf` use `local group this`.

## Pitfalls

- A group's locality can change mid-mission (HC transfer, HC disconnect → server takes over). Don't cache locality decisions.
- `local _group` returns false when the group is null — guard `isNull` first.
- Inside a waypoint activation string, `this` is the group leader (Object), not the group. Use `group this`.
