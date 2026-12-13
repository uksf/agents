---
title: "SQF deleteGroup is local-only — use createGroup deleteWhenEmpty"
summary: "`deleteGroup` requires the group to be local to the executing machine — silently no-ops cross-locality. Use `createGroup [_side, true]` so the engine auto-deletes the group when its last unit leaves."
---

# SQF deleteGroup is local-only

**Claim**: `deleteGroup` is **LA Local** — group argument MUST be local to the executing machine. Cross-locality calls **silently no-op**, leaking groups one-per-call. The fix isn't to route `deleteGroup` to the right machine; it's to let the engine clean up.

## How it works

- `createGroup _side` (default syntax) creates a group that does **not** auto-delete when empty.
- `createGroup [_side, true]` (alt syntax, v1.68+) sets `deleteWhenEmpty = true` — the engine destroys the group within ~1 minute of its last unit leaving (death, deletion, transfer).
- `deleteVehicleCrew _vehicle` is GA Global / GE Global — kills crew regardless of executing machine. Combined with `deleteWhenEmpty`, the group is reaped automatically wherever it lives.

## The trap

A common pattern that **silently leaks**:
```sqf
// fnc_spawnPatrol.sqf — runs on HC via headlessEvent
private _crewGroup = createGroup _side;          // local to HC

// fnc_handleWaypointCompletion.sqf — runs on server (isServer gated)
deleteVehicleCrew _vehicle;                       // global, works
deleteVehicle _vehicle;                           // global, works
deleteGroup _crewGroup;                           // ❌ HC-local group, silent no-op on server
```

The group survives forever. No error. Slowly accumulates over a long mission.

## Correct pattern

```sqf
// At creation: opt in to engine auto-clean
private _crewGroup = createGroup [_side, true];

// At cleanup (anywhere): just delete the units
deleteVehicleCrew _vehicle;
deleteVehicle _vehicle;
// Engine reaps _crewGroup within ~1 min
```

Or — if you must `deleteGroup` explicitly — execute it where the group is local (use a CBA event targeted at the group's owner machine).

## Where used

- UKSF modpack `addons/vehiclepatrols/` — switched to alt-syntax 2026-04-23 after PR review uncovered the leak (PR #1187).

## Pitfalls

- **Default `createGroup _side` does NOT auto-delete.** You must use the 2-arg alt syntax.
- **Auto-delete is delayed up to ~1 min.** Fine for cleanup, not for tight reuse loops.
- **`deleteGroupWhenEmpty` is a separate command** that toggles the flag on an existing group — useful when you didn't create it.
- Wiki prose: *"Manually deleting all units from a group does not automatically delete the empty group. To force the group to get auto-deleted when empty, use deleteGroupWhenEmpty."*
