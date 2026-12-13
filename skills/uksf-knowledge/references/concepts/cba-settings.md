---
title: "CBA settings: sources, priority, and test runs"
summary: "How CBA picks a setting value: client, mission, and server sources, force and force force priority, server force force beats mission force; mission cba_settings.sqf needs cba_settings_hasSettingsFile; registry accessors; DevRun copies the modpack cba_settings.sqf only when MODPACK_REPO_PATH holds it."
---
# CBA settings: sources, priority, and test runs

Read this before you report a CBA setting value as wrong, or before you build a test mission that needs UKSF setting values. Source facts on this page were checked against CBA `addons/settings` at CBA commit `c17fa019` (2026-11-24) unless a section gives another date.

## Three sources and their priority

A setting value can come from three sources:

- **client**: the player's own settings (profile).
- **mission**: the mission folder `cba_settings.sqf`, or the settings Eden saves in the mission.
- **server**: the server `userconfig/cba_settings.sqf` and the server admin's settings.

In a settings file, a line that starts with `force` has priority 1 and a line that starts with `force force` has priority 2. A plain line has priority 0 (`fnc_parse.sqf`).

`CBA_settings_fnc_priority` caps each source: client at most 0, mission at most 1, server at most 2. A setting registered as global (`_isGlobal` 1) gets at least 1 from the server. A setting registered as local (`_isGlobal` 2) is capped at 0 for every source. The highest number wins. On a tie the first source in the order client, mission, server wins (`SANITIZE_PRIORITY` in `script_component.hpp`, `fnc_priority.sqf`). Consequences:

- With nothing forced, the client value wins.
- A mission `force` beats the client. A server `force` ties with it at 1, and the mission wins the tie.
- A server `force force` (2) beats a mission `force`. The mission file cannot override it.

`[_setting] call CBA_settings_fnc_priority` returns `"client"`, `"mission"`, or `"server"`: the source that wins now. It never returns `"default"`. CBA does not record which addon set a value. A value is forced from elsewhere when the result is not `"client"`.

## Mission files need `cba_settings_hasSettingsFile`

CBA reads a mission folder `cba_settings.sqf` only when `getMissionConfigValue ["cba_settings_hasSettingsFile", false]` is `true` or `1` (`initSettings.inc.sqf` and `fnc_initDisplay3DEN.sqf` use this check). The game options display is different: in Eden, `fnc_initDisplayGameOptions.sqf` reloads the mission file whenever the file exists, and ignores the flag. A mission can therefore show the file's values in the Eden options menu and still not load them at mission start. Eden writes the flag to `mission.sqm` when it saves a mission next to a `cba_settings.sqf`:

```cpp
class CfgMissionConfig {
    cba_settings_hasSettingsFile = 1;
};
```

A script-generated mission must put `cba_settings_hasSettingsFile = 1;` in its `description.ext`. Without it the file is never read, and `CBA_settings_fnc_priority` reports the server or client source for a setting the mission file forces.

## DevRun copies the modpack settings only when it finds them

The UKSF servers load the modpack `cba_settings.sqf`, so its forced values apply there. The UKSF API `DevRunLauncher` copies the same settings into each DevRun, and each copy happens only when its source file exists:

- Server level: `<MODPACK_REPO_PATH>/cba_settings.sqf` to `<SERVER_PATH_DEV>/userconfig/cba_settings.sqf`, overwritten on each run.
- Mission level: `<MODPACK_REPO_PATH>/UKSFTemplate.VR/cba_settings.sqf` into the mission as `cba_settings.sqf`. The generated `description.ext` sets `cba_settings_hasSettingsFile = 1`.

When a source file is missing, that level gets no copy, and a runtime read shows the addon default. A visual client run outside the API gets neither copy. Before you report a setting value from a DevRun as a defect, check that `MODPACK_REPO_PATH` points at a modpack checkout that holds both files. Otherwise read the forced value from the modpack `cba_settings.sqf`. History: a DevRun on 2026-11-18, before the API made these copies, read `comspec_atak_native_local_only=false` and `comspec_atak_native_mpu_voice=true` while the modpack forces `true` and `false`.

## Reading the settings registry from SQF

Checked against CBA source on 2026-05-03 for the UKSF game-data export.

- `cba_settings_allSettings` is an ARRAY of setting names. Addons fill it when they call `CBA_fnc_addSetting` in preInit, so iterate it in postInit or later.
- Metadata per setting is on the `cba_settings_default` namespace (not a HashMap):

```sqf
(cba_settings_default getVariable _settingName) params [
    "_defaultValue", "_settingName", "_settingType", "_settingData",
    "_category", "_displayName", "_tooltip",
    "_isGlobal",     // NUMBER: 0 per client, 1 global (server-forceable), 2 local only
    "_script", "_subCategory"
];
```

| `_settingType` | `_settingData` |
|---|---|
| `CHECKBOX` | `[]` |
| `EDITBOX` | `[isPassword, sanitizeFn]` |
| `LIST` | `[values, labels, tooltips]` |
| `SLIDER` | `[min, max, trailingDecimals, isPercentage]` (the default value is `_defaultValue`, not in this array) |
| `COLOR` | `[]` |
| `TIME` | `[min, max]` in seconds |

- `_category`, `_displayName`, `_tooltip`, and `_subCategory` are stored already localized. `fnc_init.sqf` calls `localize` on each one that `isLocalized` accepts before it writes the entry. LIST labels and tooltips inside `_settingData` are localized the same way. Setting names and values stay as registered.
- `[_source, _exportDefault] call cba_settings_fnc_export` returns the `cba_settings.sqf` text for `"client"`, `"mission"`, or `"server"`. With `_exportDefault` false it emits a setting when its value differs from the default, or when its priority is forced above the unforced priority for that source (so a forced default value is still exported). It does not copy to the clipboard; only the GUI handler does.
- `_isGlobal` is a number, not a boolean. Serialise it as a number or an enum name.

## Superseded pages

This page replaces: cba-mission-settings-hassettingsfile-gate (its priority section was wrong: it said the mission always wins and that `priority` can return `"default"`), devrun-does-not-load-server-cba-settings, and the CBA settings registry source note (its priority section listed `"userconfig"` and `"missionConfig"` as return values, which `fnc_priority.sqf` never returns).
