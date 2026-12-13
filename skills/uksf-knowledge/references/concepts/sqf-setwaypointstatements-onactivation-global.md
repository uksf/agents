---
title: "setWaypointStatements OnActivation runs on every machine"
summary: "A waypoint's OnActivation block fires globally — on every client, server, and HC — when the condition completes. Calling setWaypointStatements on only one machine does NOT confine activation to that machine. Always gate inside the activation string."
---

# setWaypointStatements OnActivation runs on every machine

**Claim**: BI wiki on `setWaypointStatements`: *"The Condition code is evaluated on the group owner's machine. ... The OnActivation code is executed globally, a.k.a on every client! See Waypoints."* The stored statements replicate, and the OnActivation block fires on every machine when the condition resolves true. **Setting statements on only one machine does NOT scope activation to that machine.**

## Why this matters

If your activation block does work that should only happen once (delete a group, spawn a thing, modify state), and you forget the gate, you get N parallel calls — one per connected client/HC/server. Symptoms: duplicate spawns, double-deletions, locality drift, broken cleanup.

## Correct pattern

Embed the locality gate as the **first statement** in the activation string:

```sqf
_waypoint setWaypointStatements [
    "true",
    format ["if !(local group this) exitWith {}; [vehicle this, group this, %1, %2] call %3;",
        _arg1, _arg2, QFUNC(handler)]
];
```

`this` inside a waypoint statement is the group leader, so `group this` is the group, `vehicle this` is the leader's current vehicle.

## Choice of gate: group-local vs isServer

- `if !(local group this) exitWith {};` — preferred. Honours HC-owned groups (e.g. transferred via ACE headless). Keeps execution where the group's authoritative commands (`deleteWaypoint`, `deleteGroup`) work.
- `if !(isServer) exitWith {};` — only correct if the group is guaranteed server-local for the mission's lifetime. Breaks if anything moves the group to HC.

See [sqf-group-locality-vs-isserver-gate](sqf-group-locality-vs-isserver-gate.md) for the wider rule.

## Where used

- UKSF modpack `addons/airthreat/`, `addons/vehiclepatrols/` — both use group-local gates inside activation strings (2026-04-23).

## Pitfalls

- The wiki page for `setWaypointStatements` lacks the standard GA/GE/EA/EE locality icons (categories don't include `Effect Local`/`Effect Global`). The prose paragraph is the authoritative source — don't infer "Effect Local → only fires where set". The wiki's prose contradicts that inference.
- Condition block runs on group owner only; OnActivation runs everywhere. They don't share locality.
- `this` ≠ `_x`: `this` is the group leader, not the calling waypoint.
- Defense-in-depth: also gate inside the called handler function so other call sites are protected.
