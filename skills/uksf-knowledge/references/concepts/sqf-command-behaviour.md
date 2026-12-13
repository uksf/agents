---
title: "SQF command behaviour and style rules"
summary: "SQF traps an agent hits when writing or reviewing code: no closures, apply+continue inserts nil, deleteAt -1 no-op, _arr#N style, parseJSON mode 2 HashMap, unordered HashMap keys, surfaceIsWater wave flicker, HandleChatMessage typed-chat filter."
---
# SQF command behaviour and style rules

This page collects SQF command behaviour that is easy to get wrong. Each section states the rule, then the evidence. For locality rules (groups, headless clients, waypoints), read [arma-locality-and-headless-clients](arma-locality-and-headless-clients.md). For commands, check the BI wiki with the `sqf-command-lookup` skill.

## Rules at a glance

| Situation | Do this | Not this |
|---|---|---|
| Code block stored for later (event handler, PFH, `waitAndExecute`, HashMap value) | Keep the data in a `GVAR` or pass it as an argument | Read a `private` variable of the defining scope |
| Read one array element | `_array#0` | `_array select 0` |
| Drop elements while mapping | `(_array select {...}) apply {...}`, or `forEach` + `pushBack` | `continue` inside `apply` |
| Remove a found element | `_array deleteAt (_array find _value)` | A `-1` guard before `deleteAt` |
| JSON into a map | `[_json, 2] call CBA_fnc_parseJSON`, then `getOrDefault` and `keys` | `getVariable` on the result |
| Iterate a HashMap | Sort the keys first if order matters | Assume an order |
| Water test that must give the same answer later | `getTerrainHeightASL _pos < -0.3` | `surfaceIsWater` |
| Relay only text a player typed | `_sentenceType == 0 && _chatMessageType == 0 && _person == player` | `_isPlayerMessage` |

## Code blocks do not capture scope

SQF uses dynamic scoping. A code block (`{...}`) looks up variables in the scope that calls it, not the scope that defined it. A block stored and called later sees `nil` for the `private` variables of its defining scope. Put data that a callback needs in a component global (`GVAR`) or in the callback arguments. This applies to CBA event handlers, PFH callbacks, `CBA_fnc_waitAndExecute`, `Draw3D` handlers, and blocks stored in HashMaps.

## Array indexing: `_array#N`

UKSF style uses the `#` operator for reads: `_array#0`, `(_entry#1) pushBack _value`. Write no spaces around `#`. Keep `set` for assignment and `select {code}` for filters, because `#` does neither. An index out of range is a runtime error, as with `select`. `hemtt check` does not enforce this style. Reviewers do.

## `apply` with `continue` inserts nil

`continue` inside `apply` ends that iteration but still writes a slot. The slot is `nil`, and the result keeps the input length. In `select` and `forEach`, `continue` omits the element.

```sqf
// WRONG: nil holes, count still includes them
private _alive = _vehicles apply { if (isNull _x || {!alive _x}) then { continue }; _x };

// RIGHT
private _alive = _vehicles select { !isNull _x && {alive _x} };
```

Evidence: this made `uksf_airthreat_fnc_registerDebugProvider` send dead airframes to Zeus as ghost slots. The BI wiki `continue` page was blocked to scripted fetch at the time, so the exact wiki wording is [unverified].

Related trap: `objNull getVariable [key, default]` returns the default, so a missed `isNull` check reads like fresh state.

## `deleteAt -1` is a safe no-op

The single-index form `_array deleteAt -1` returns Nothing, changes nothing, and raises no error. BI wiki: "if the index is a negative Number, no error will appear, making it ideal for using with find or findIf." So `_array deleteAt (_array find _value)` needs no guard. The multi-index form `_array deleteAt [-1, 0]` (Arma 2.18 and later) treats `-1` as the last element. Other array commands do not share the no-op rule.

## `CBA_fnc_parseJSON` mode 2 returns a native HashMap

Mode 2 returns the engine HashMap type (Arma 3 2.02 and later), not the Location or Namespace that older modes return. Use `getOrDefault`, `keys`, and `set`. `getVariable` and `CBA_fnc_allVariables` fail on it, with an unclear error. Always pass the mode explicitly.

Native HashMap iteration order is not specified. Never depend on the order of `keys _map` or `forEach` over a map.

## `surfaceIsWater` follows the waves

`surfaceIsWater` tests the current wave surface, not a fixed sea level. Terrain within about 0.1 m of sea level reads wet for part of each wave cycle while `dayTime` does not change. Measured on a dedicated server with `waves = 0.1` (26 October 2026): five points between +0.08 m and -0.11 m ASL read wet for 10 to 20 of every 30 one-second samples.

When two checks of one point must agree over time, such as building a land route and later validating it, test terrain depth: `getTerrainHeightASL _pos < -0.3`. Keep `surfaceIsWater` where the current visual water state matters, such as placing a boat.

## HandleChatMessage: typed chat versus radio protocol

`_isPlayerMessage` means the message is addressed to the player, not typed by the player. A filter on `_isPlayerMessage` and `_person == player` also passes the player unit's automatic radio callouts, such as `Contact - infantry` and `Grid: 035130`.

Parameters, in order: `_channel, _owner, _from, _text, _person, _name, _strID, _forcedDisplay, _isPlayerMessage, _sentenceType, _chatMessageType, _params`.

- `sentenceType`: 0 normal, 1 radio protocol.
- `chatMessageType`: 0 generic, 1 SimpleMove, 2 KillConfirmation.
- Channel 16 is system chat. Exclude it, so that a line you show with `systemChat` does not come back.
- Do not call `systemChat`, `sideChat`, or another chat command inside the handler. The BI wiki warns that this recurses and freezes the game. A `callExtension` call is safe.

Source: BI wiki `Arma_3:_Mission_Event_Handlers#HandleChatMessage` (read 2026-10-04). Observed in a multiplayer test: callouts passed the old filter and stopped after the change. The positive path (a typed line passing) was not tested live.

## Superseded pages

This page replaces: sqf-hash-operator-array-indexing, sqf-apply-continue-inserts-nil, sqf-deleteat-negative-safe-noop, sqf-surfaceiswater-follows-waves, cba-parsejson-hashmap-return, arma3-handlechatmessage-typed-chat-filter.
