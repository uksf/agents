---
title: "SQF apply+continue inserts nil"
summary: "continue inside apply does not omit the element. It inserts nil into the result. Filter with select, or pushBack from forEach."
---
# SQF `apply` + `continue` inserts nil

**Claim**: `continue` inside `apply` skips the rest of that iteration, then still writes a slot. The slot is `nil` / Nothing. The result length stays the same as the input. `select` and `forEach` do not share this behaviour: `continue` there omits the element.

**Source**: BI wiki `continue` (https://community.bistudio.com/wiki/continue). Scripted fetch was HTTP 403 this session. Exact wiki wording is [unverified]; the behaviour is the reason `uksf_airthreat_fnc_registerDebugProvider` was filtering dead airframes with `apply` + `continue` and still sending ghost mission slots to Zeus.

**Implication**:
```sqf
// WRONG — nil holes, count still includes them
private _alive = _vehicles apply {
    if (isNull _x || {!alive _x}) then { continue };
    _x
};

// RIGHT — omit, then map
private _alive = (_vehicles select { !isNull _x && {alive _x} }) apply { _x };

// RIGHT — forEach continue omits
private _alive = [];
{
    if (isNull _x || {!alive _x}) then { continue };
    _alive pushBack _x;
} forEach _vehicles;
```

**Why it matters**:
- A Zeus/HUD transform that `continue`s dead objects still reports them as active.
- `count` and later `params` on those slots then lie or error. A failed getter can leave the last good debug payload on screen.

**Pitfalls**:
- `isNull` on a deleted object is true. The filter must omit, not only skip the body.
- `objNull getVariable [key, default]` returns the default. A missed `isNull` on a dead airframe looks like a fresh mission timer.
