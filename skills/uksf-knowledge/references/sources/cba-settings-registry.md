---
title: "cba-settings-registry"
summary: "CBA settings registry accessors: enumerate cba_settings_allSettings, read per-setting metadata via cba_settings_default namespace getVariable, export/priority fn signatures."
---

# CBA Settings Registry — accessor reference

Confirmed against CBA source 2026-05-03 while implementing the UKSF modpack game-data export feature. Useful any time SQF needs to enumerate or read CBA's runtime settings.

## Registry shape

`cba_settings_allSettings` — plain ARRAY of setting-name strings. Populated lazily as each addon calls `cba_fnc_addSetting` in `preInit`. Safe to iterate by `postInit`.

## Per-setting metadata

Stored on the `cba_settings_default` namespace (NOT a HashMap — created via uiNamespace trick in `initSettings.inc.sqf`, accessed via `getVariable`):

```sqf
(cba_settings_default getVariable _settingName) params [
    "_defaultValue",  // 0 — any type
    "_settingName",   // 1 — string (same as the iteration key)
    "_settingType",   // 2 — "CHECKBOX" | "EDITBOX" | "LIST" | "SLIDER" | "COLOR" | "TIME"
    "_settingData",   // 3 — type-dependent shape, see below
    "_category",      // 4 — string OR `$STR_…` token
    "_displayName",   // 5 — same
    "_tooltip",       // 6 — same
    "_isGlobal",      // 7 — NUMBER 0/1/2 (NOT a bool):
                      //     0 = perClient, 1 = globalForceable, 2 = localLocked
    "_script",        // 8 — onChange callback
    "_subCategory"    // 9 — string OR token
];
```

## `_settingData` shape per type

| `_settingType` | Shape |
|----------------|-------|
| `CHECKBOX`     | `[]` |
| `EDITBOX`      | `[isPassword: BOOL, sanitizeFn: CODE/STRING]` |
| `LIST`         | `[values: ARRAY, labels: ARRAY, tooltips: ARRAY]` |
| `SLIDER`       | `[min, max, trailingDecimals, isPercentage]` — note `_defaultValue` is at index 0 of the outer params, NOT inside `_settingData` |
| `COLOR`        | `[]` |
| `TIME`         | `[min, max]` (seconds) |

## Display string localisation

`_category`, `_displayName`, `_tooltip`, `_subCategory` are stored verbatim from the addon's `addSetting` call. Some addons pass `localize "$STR_…"` (already resolved), others pass the raw token. Apply this defensively (mirrors CBA's own export logic in `fnc_export.sqf:41-43`):

```sqf
if (isLocalized _str) then { localize _str } else { _str }
```

## Export function

```sqf
[_source, _exportDefault] call cba_settings_fnc_export
```

- `_source` ∈ `"client" | "mission" | "server"` (default `"client"`).
- `_exportDefault` BOOL (default `true`) — when true, every setting is emitted (matches in-game UI default); when false, only non-default lines (the diff you'd actually deploy as `cba_settings.sqf`).
- Returns: STRING — `cba_settings.sqf` body. `force `/`force force ` prefixes selected by priority. Categories prefixed by `// <category>` comment headers. **Does not** copy to clipboard automatically — that only happens in the GUI handler (`fnc_gui_export.sqf`).

For the in-game Settings → Export UI emission, `["server", true]` mirrors the GUI's default behaviour for a server admin.

## Priority lookup (where the current value is coming from)

```sqf
[_settingName] call cba_settings_fnc_priority
```

Returns one of `"client" | "mission" | "server" | "userconfig" | "missionConfig"` — the namespace currently winning. CBA does NOT track which *addon* set the value — only which namespace currently has highest priority. A setting is "currently forced" iff priority ≠ `"client"`.

## Gotchas

- Iterating before `postInit` may miss settings (lazy registration in `preInit`).
- Server-namespace operations need `isServer`-gated execution; on a synthetic dedicated server in `postInit`, this is fine.
- `_isGlobal` being 0/1/2 (not a bool) trips up naive serialisation — emit as int or expand to enum string.
