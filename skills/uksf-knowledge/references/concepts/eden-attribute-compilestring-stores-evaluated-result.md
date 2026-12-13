---
title: "Eden attribute compileString = 1 stores evaluated result, breaks parseSimpleArray flow"
summary: "Setting compileString = 1 on an Eden module Edit attribute makes _value the result of `call compile <input>`, not the raw string. Mismatched with downstream parseSimpleArray-based parsers that expect a string."
---
## What

Eden module attribute config flag `compileString = 1` (Cfg3DEN attribute property) changes the type of `_value` passed to `expression`:

| Without `compileString` | With `compileString = 1` |
|---|---|
| `_value` = raw user-typed string, e.g. `"['a','b']"` | `_value` = result of `call compile <input>`, e.g. array `["a","b"]` |

If `expression` blindly does `_this setVariable [QGVAR(name), _value, true]`, the **type stored on the logic** changes accordingly.

## Why it bites

Established UKSF / ACE pattern for module list attributes is: store the **string**, parse later via `parseSimpleArray` (wrapped in `uksf_common_fnc_convertToArray`). Adding `compileString = 1` to one attribute while keeping the same `convertToArray` consumer breaks it:

- `convertToArray` `params [["_value", [], [[], ""]]]` rejects code/sequence-eval results that aren't ARRAY or STRING → returns default `[]`.
- Even when input *is* a valid array literal `["a","b"]`, the path is now a coincidence — flip the user input to the comma-sequence form the tooltip suggests (`'a','b','c'`) and it silently becomes a parse error / last-string-only / nil → empty array → silent module exit.

Result: module bails with at most a WARNING in RPT, no on-screen feedback, identical failure across every input combination.

## Concrete instance

UKSF modpack `addons/autoplace/CfgVehicles.hpp` `GVAR(unitListString)` shipped with `compileString = 1` from initial commit (`1c0b8c83`, 2026-04-09). Sibling modules (`caches`, `ied`, `vehiclepatrols`, `aicountermortar`) all use **plain `Edit`** with no `compileString`, store the raw string, and `convertToArray` runs `parseSimpleArray` on it. Autoplace was the outlier; it "worked" in dev only because the dev tested with bracket-array literal input which happened to survive both code paths. PR1186 merge to main (2026-04-23) surfaced the bug when other testers entered the tooltip-suggested form.

Fix: drop `compileString = 1`. Now matches the proven pattern.

## Rule of thumb

For Eden Edit attributes consumed by `parseSimpleArray` / `convertToArray`:
- **Don't use `compileString`.** Let the value stay a string.
- Default value goes in as a quoted SQF array literal: `defaultValue = "['unit_a','unit_b']"`.
- Tooltip should describe the bracket-and-quote form, since that's what `parseSimpleArray` parses.

`compileString = 1` is appropriate for attributes that need full SQF expression evaluation (e.g. dynamic computed values, code blocks) — not for static class-name lists.

## See also

- BIS wiki: [Eden Editor: Configuring Attribute](https://community.bistudio.com/wiki/Eden_Editor:_Configuring_Attribute) — `compileString` semantics
- Modpack `addons/common/functions/fnc_convertToArray.sqf` — the consumer
