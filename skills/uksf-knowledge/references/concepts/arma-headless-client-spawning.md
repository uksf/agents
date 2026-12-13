---
title: "Arma headless-client spawning via headlessEvent is valid"
summary: "`createVehicle` / `createVehicleCrew` on headless clients via CBA `headlessEvent` is fine. Engine handles network replication. Don't wrap in unnecessary `if (isServer)` guards."
---

# Arma headless-client spawning is valid

**Claim**: Spawning vehicles + AI (`createVehicle`, `createVehicleCrew`) on a headless client via `EFUNC(common,headlessEvent)` is perfectly valid. The HC creates the objects locally, and the engine replicates them across the network. **Do not** add `if (isServer)` guards around spawn code that is already routed through `headlessEvent`.

**Rationale**:
- The common misconception is that `createVehicle` must run on the server for networked persistence. It doesn't — whichever machine creates the object owns its network locality, and Arma's engine handles replication.
- **Offloading spawn to HC reduces server CPU load**, which is the whole point of having a headless client in the first place.

**Correct pattern**:
```sqf
// Dispatch — runs anywhere, routes to HC or server fallback
[QEGVAR(someMod,spawnThing), [_position, _type]] call EFUNC(common,headlessEvent);

// Handler — runs wherever the event lands
[QEGVAR(someMod,spawnThing), {
    params ["_position", "_type"];
    private _vehicle = createVehicle [_type, _position, [], 0, "NONE"];
    createVehicleCrew _vehicle;
}] call CBA_fnc_addEventHandler;
```

**Anti-pattern (don't do)**:
```sqf
// BAD — unnecessary server guard defeats the point of headless
[QEGVAR(someMod,spawnThing), {
    if (!isServer) exitWith {};  // ❌ wrong
    // ... spawn ...
}] call CBA_fnc_addEventHandler;
```

**When server-only IS required**:
- Database writes, persistent state, scoring — these need server authority.
- Spawning alone does not.

**Where used**:
- UKSF airthreat component (corrected 2026-03-24 after initial server-only assumption).
- Any HC-distributed AI spawn logic in UKSF modpack.

**Pitfalls**:
- Ownership changes: if the HC disconnects, objects it owns may need reassignment.
- Event routing: `headlessEvent` will fall back to server if no HC is present. Handlers must tolerate either case.
- Don't confuse with `remoteExec` — `headlessEvent` is CBA's specifically-HC-targeted routing, not generic remote execution.
