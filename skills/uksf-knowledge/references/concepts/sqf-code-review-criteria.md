---
title: "SQF code review criteria"
summary: "Eleven review categories for UKSF SQF changes: correctness, syntax, command usage, CBA/XEH handlers, ACE preference, locality and JIP behaviour, edge cases, optimisation, style, Eden modules, CBA HashMaps. Applied on top of universal review dimensions."
---
# SQF code review criteria

Review UKSF SQF changes against these categories on top of the universal review dimensions. Verify any command you are unsure about on the BI wiki. For each non-SQF producer or consumer, compare the wire contract field by field: object property names, and the order, type, and meaning of every positional array element against `params`. Never review only one side of the boundary.

### 1. Bugs and Correctness
- Uninitialized or potentially nil variables
- Missing `private` declarations for local variables
- Incorrect scope — local vs global variable usage
- Return value mishandling (commands that return different types)
- Race conditions in scheduled vs unscheduled execution
- Missing or incorrect `isServer`/`isLocal`/`hasInterface`/`local _group` guards
- Null object checks (`isNull`, `objNull`, `grpNull`, etc.) — `alive objNull` returns false safely, no guard needed
- ACE-unconscious driver/pilot still occupies vehicle (`driver _vehicle` returns the unit, not objNull). Use `!alive (driver _vehicle)` not `isNull` to detect dead crew
- **No lexical closures** — SQF blocks don't capture private vars from defining scope. Stored callbacks (event handlers, PFHs, hashmap values, debug providers) must use GVAR for shared data, not private locals

### 2. SQF Syntax and Language
- Correct use of `;` vs `,` (statement terminator vs array separator)
- Proper `if/then/else` structure (SQF uses `then` keyword)
- Array manipulation correctness (`pushBack` vs `append`, `deleteAt` behavior)
- `deleteAt -1` (single-index form) is a **safe no-op** — don't add -1 guards around `find`/`findIf`. Multi-index `deleteAt [-1, 0]` is different (treats -1 as "last")
- String handling (format vs formatText, proper escape sequences)
- `string select [start, count]` returns substring (Arma 3 only); `array select [start, count]` returns sub-array. Same operator, type-dependent result — fragile; prefer `getOrDefault` lookup maps for label work
- Correct use of `call` vs `spawn` (unscheduled vs scheduled)
- `waitUntil` / `sleep` only in scheduled contexts
- `setVariable`/`getVariable` with proper default values; third arg `true` broadcasts — don't broadcast values only read on one machine
- `publicVariable` is redundant when `setVariable [..., true]` works — prefer the latter
- `_array#N` over `_array select N` for read access (no spaces, `_x#1`). Does NOT apply to `set` (assignment) or `select` with code blocks (filter form)

### 3. Command Usage
- **Look up commands on the BI wiki** using `sqf-command-lookup` for ANY command you're not 100% certain about
- Verify parameter order and types for each command
- Check locality — does the command have local or global effect?
  - **Locality flavours**: GA (Global Argument) / LA (Local Argument) for inputs; GE (Global Effect) / LE (Local Effect) for outputs. The wiki lists these per command.
  - Common LA Local: `deleteGroup`, `setWaypointPosition`, `addWaypoint`, `deleteWaypoint`, `setCurrentWaypoint`, `joinSilent`. Call where the group is local.
  - Common GA Global: `deleteVehicle`, `deleteVehicleCrew`. Safe from anywhere.
- Check if command requires alternative syntax for JIP (Join In Progress) compatibility
- Verify return types match how the result is used
- Prefer `==`/`!=` for **number** comparisons; reserve `isEqualTo`/`isNotEqualTo` for arrays/strings/configs/objects
- HEMTT lint L-S19: `!(_x isEqualTo [])` → `_x isNotEqualTo []` (and similar double-negation cleanups)
- HEMTT lint L-S18: `vehicle _x == _x` → `isNull objectParent _x`; `vehicle _x != _x` → `!isNull objectParent _x`
- HEMTT lint L-S25: `count waypoints _group > 0` → `waypoints _group isNotEqualTo []`
- Prefer `createHashMapFromArray` over parallel arrays where appropriate

### 4. Function and Event Handler Usage
- CBA event handlers: correct registration/removal pattern (`addEventHandler`/`removeEventHandler` vs CBA's `CBA_fnc_addEventHandler`)
- Correct use of CBA macros (`FUNC`, `QFUNC`, `GVAR`, `QGVAR`, `EFUNC`, `EGVAR`, etc.)
- Function naming follows project conventions (`PREFIX_fnc_functionName`)
- XEH (Extended Event Handlers) used correctly — `preInit`, `postInit`, `preStart` lifecycle
- Event handler arguments destructured correctly (`params` with correct indices)
- `params` used with proper type checking and defaults: `params [ ["_var", defaultVal, [typeCheck]] ]`
- Empty-string slot in destructure to skip a position: `_x params ["", "_vehicle"]`
- Correct `remoteExecCall` vs `remoteExec` usage (the `Call` variant is almost always preferred)
- **PFH pattern** (CLAUDE.md): `params ["_args", "_idPFH"]`, then `_args params [...]`. Remove via `_idPFH`, never `_thisHandle`
- **`apply` with `continue`** produces nil slots in the result array — downstream consumers (forEach, network serialisation) must handle nil entries. If avoiding nils matters, use `select`/filter pattern instead.
- **CBA event scope**: `localEvent` fires on calling machine only. If the handler logic must run on server (e.g. unregisterMission gated `isServer`), call from server context — or use `serverEvent` to route there explicitly
- **Defensive function-level `isServer` guard**: when a docstring says "server only", add `if !(isServer) exitWith {};` after `params` even if all current callers are server-side. Cheap, future-proof.

### 5. ACE Framework Preference
- Use ACE functions over vanilla where available (e.g. `ace_common_fnc_player` over `player`)
- ACE medical, interaction, cargo, logistics APIs used correctly
- ACE settings framework for configurable values
- ACE event system for cross-module communication where applicable
- Check for ACE compatibility issues with custom implementations
- **`ace_refuel_fuelCapacity` only** for litre-based calcs — vanilla `fuelCapacity` is in engine units. Missing → skip, do NOT fall back. Sparse on 3rd-party mods.
- **`acex_headless_blacklist` setVariable** prevents ACEX from transferring a specific group to HC — use when a feature requires server-locality of the group's PFH
- Use uksf_common utilities (`ALL_PLAYERS` macro, `EFUNC(common,headlessEvent)`, `EFUNC(common,convertToArray)`) before writing custom equivalents

### 6. Behavioral and Logic Issues *(SQF-specific; the universal "does it do what was intended" pass lives in deep-review)*
- Timing assumptions — will this work if called at mission start before objects initialize?
- JIP compatibility — will late joiners get correct state?
- **Locality issues** — is the code running where it needs to (server vs client vs HC)?
  - **Group-touching code (waypoints, lifecycle, members) gates on `local _group`, not `isServer`.** ACEX HC may transfer groups; `isServer` then runs on the wrong machine, locality-strict commands silently no-op, leaks accumulate
  - Inside `setWaypointStatements` OnActivation strings: gate with `if !(local group this) exitWith {};` — `this` is the leader, `group this` is the group. **Per BI wiki, OnActivation runs globally on every machine**, so this gate is mandatory if the activation does single-instance work
  - Reserve `isServer` for genuinely server-authoritative work: DB writes, scoring, persistent state
  - HC spawning (`createVehicle`, `createVehicleCrew` on HC via `headlessEvent`) is **valid** — don't add unnecessary server guards
  - Airthreat addon is intentionally server-only (post-2026-03-30) for state-locality reasons; preserve that
- Respawn handling — does state survive player respawn?
- **Group locality can change mid-mission** (HC transfer, HC disconnect, etc.) — don't cache locality decisions

### 7. Edge Cases
- Empty array handling (`forEach` on empty array is fine, `select` on empty array crashes)
- `_array select { code }` is the **filter** form — different beast from index `select`
- Null/nil object references after deletion (`isNull` is the check; `objNull`/`grpNull`/`controlNull`/`displayNull`/`taskNull` for type-specific defaults)
- What happens when the target unit/vehicle is dead or destroyed? Destroyed ≠ null until `deleteVehicle` fires
- Network boundary: what if the object is not local? Locality changes after HC transfer / vehicle creator disconnect
- Multiple simultaneous invocations (reentrance) — especially for event handlers and PFHs
- Mission end / disconnection cleanup — orphan resources (groups, vehicles, markers, laser targets, PFHs)
- **Group leak via cross-locality `deleteGroup`**: `deleteGroup` is LA Local. If the group is HC-local but cleanup runs on server, the call silently no-ops and leaks. Fix: create with `createGroup [_side, true]` (deleteWhenEmpty flag) — engine reaps the group within ~1 min of last unit leaving. Combine with global `deleteVehicleCrew`.
- **Default `createGroup _side` does NOT auto-delete.** You must opt in via the 2-arg alt syntax.
- **`createVehicleCrew` uses config `crew =` classname → forces faction-correct side.** To put the vehicle on a chosen side, follow with `(crew _vehicle) joinSilent _sideGroup`. Check `isNull (effectiveCommander _vehicle)` afterwards — config without `crew =` produces a no-op spawn.
- **Mid-mission orphans (alive vehicle + dead/missing pilot)**: airframe doesn't auto-clean; need a tracking list and timed sweep, not "wait for wreck → uksf_cleanup"
- **Stale debug data**: serialisers passing arrays across network can ship nil/unexpected types after hot-reload or `apply`+`continue` skips. Use type-tolerant lookups (e.g. `getOrDefault`) over substring/index tricks for label/format work.

### 8. Cleanup, Simplification, Optimization *(SQF-specific; generic dead-code/complexity cleanup lives in deep-review)*
- Replace verbose patterns with idiomatic SQF (`{} count` vs `{} forEach` for filtering)
- Use `select` with condition syntax where appropriate
- Avoid unnecessary `call compile` — use direct function references
- Reduce unnecessary `toString`/`parseNumber` conversions
- Don't broadcast `setVariable` (3rd arg `true`) when only one machine reads the value
- Reduce repeated `getVariable` calls — cache locally
- `isNil` checks vs proper `getVariable` with default values
- Cache static-per-call data outside PFH closures (e.g. `weapons _vehicle`, weapon-type filters via `BIS_fnc_itemType`) — thread via PFH args, don't recompute every tick
- Consolidate duplicate logic into shared functions (e.g. one `handleMissionEnd` for non-RTB exit gates instead of inline cleanup at every call site)
- Use raw area arrays `[position, sizeA, sizeB, angle, isRectangle]` with `inArea`. **Don't create markers solely for internal proximity checks** — markers are for visuals, not zone storage
- HEMTT compile cache: when iterating SQF in a single component, suggest per-component `#define DISABLE_COMPILE_CACHE` in `script_component.hpp` (faster mission restart than global `@cache`). Remind to revert before commit

### 9. Style and Conventions (from MEMORY.md)
- **No abbreviated variable names** — `_position` not `_pos`, `_vehicle` not `_veh`, `_distance` not `_dist`
- **UK English spelling** — `visualise`, `colour`, `behaviour`, `centre`, `defence` in identifiers, comments, user-facing strings
- Consistent formatting and indentation; no tabs (HEMTT enforces)
- Semicolons after closing braces (`};` not `}`)
- **Sparse comments**: only when logic isn't self-evident. Skip restate-the-code comments and multi-paragraph rationale (those belong in commit messages). One-liners are OK for off-by-ones, workarounds, subtle ordering deps
- **Function header stays accurate** — the top `/* */` header is the file's documentation and the only allowed comment. Every `fnc_*.sqf` keeps one. Parameters lists every `params [...]` entry in order with type and default; Description, Return value, and Example match what the code does now. A change to behaviour or params that leaves the header stale is a finding.
- **Function header descriptions stay generic** — describe what the function does in the abstract, no specific assets/classnames/scenarios that motivated it (those date the doc and read as noise)
- **Log through CBA macros only** — addon SQF logs with `INFO`, `WARNING`, `ERROR` and their `_N` forms (or `LOG`/`TRACE` for debug detail). A direct `diag_log`, or a message with an invented tag such as `[LC]`, is a finding. Rule: SQF logging: use the CBA macros, never diag_log
- CBA TRACE macro usage: message is descriptive text, variables listed as separate args (e.g. `TRACE_2("description",_var1,_var2)` — auto-formats `_var1=value, _var2=value`)

### 10. Eden Modules and Configs
- Full inheritance chain for modules in `CfgVehicles`: `Logic` → `Module_F : Logic { class AttributesBase; }` → `MyModule : Module_F { class AttributesBase : AttributesBase { class ModuleDescription; }; class ModuleDescription; }` → child re-inherits AttributesBase + ModuleDescription at both nested + top level. Reference `ModuleCombatPatrol_Init_F` in the config cache for a working example.
- **Eden Edit attribute `compileString = 1` flips `_value` type** — passes `call compile <input>`, not the raw string. Breaks downstream `parseSimpleArray` / `convertToArray` consumers that expect a string. **Don't use it on class-name list attributes**; default value should be a quoted SQF array literal `defaultValue = "['unit_a','unit_b']"`. Reserve `compileString` for attributes that genuinely need full SQF expression evaluation
- **Eden attribute `validate = "NUMBER"` stores numeric type**, not string — `parseNumber` on it errors. Use directly or guard with `isEqualType`

### 11. CBA HashMap Specifics
- `CBA_fnc_parseJSON` mode 2 returns **native HashMap** (Arma 3 v2.02+), not Location/Namespace
- Use HashMap API: `getOrDefault`, `keys`, `set`, `deleteAt` (key-form), `forEach`
- Do NOT use `getVariable` / `CBA_fnc_allVariables` on HashMap returns — those are for Location/Namespace and fail cryptically
- HashMap iteration order is **nondeterministic** — don't rely on insertion order or sorted order. If order matters, sort `keys _map` before iterate
