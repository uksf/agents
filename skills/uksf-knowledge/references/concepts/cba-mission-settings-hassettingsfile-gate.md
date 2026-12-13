---
title: "CBA mission cba_settings.sqf requires hasSettingsFile flag"
summary: "Mission-scope cba_settings.sqf is loaded only if description.ext declares `cba_settings_hasSettingsFile = 1` — gated by getMissionConfigValue in CBA's initSettings.inc.sqf."
---

# CBA mission cba_settings.sqf requires hasSettingsFile flag

CBA's settings init checks `description.ext` before attempting to load mission-scope settings:

```
// addons/settings/initSettings.inc.sqf
if (getMissionConfigValue [QGVAR(hasSettingsFile), false] in [true, 1]) then {
    _missionConfig = preprocessFile MISSION_SETTINGS_FILE;  // "cba_settings.sqf"
    ...
};
```

**Without `cba_settings_hasSettingsFile = 1` in description.ext, the file is never read** — even if `cba_settings.sqf` is physically present in the mission folder.

## Eden behaviour

Eden writes this flag to the mission `.sqm` automatically when the mission has a `cba_settings.sqf` saved alongside it, via `class CfgMissionConfig`:

```cpp
class CfgMissionConfig {
    cba_settings_hasSettingsFile = 1;
};
```

For **scripted/synthetic missions** that bake their own `description.ext` (e.g. UKSF dev-run synthetic test server), the flag must be added explicitly to the generated description.ext.

## Symptom

`['<setting>'] call CBA_settings_fnc_priority` returns `"server"` (or `"default"` / `"client"`) instead of `"mission"`, despite a mission-folder `cba_settings.sqf` containing forced overrides.

## CBA settings priority order

1. **default** — addon-config defined value
2. **client** — per-user profile (`profile/userconfig`)
3. **server** — `userconfig/cba_settings.sqf` on the dedicated server
4. **mission** — mission-folder `cba_settings.sqf` (highest priority — overrides all)

Each higher tier overrides lower **only for forced settings** (lines starting with `force`).

## Reachable code

`addons/settings/initSettings.inc.sqf:58`, `addons/settings/fnc_initDisplay3DEN.sqf:13`, `addons/settings/fnc_initDisplayGameOptions.sqf:39`. All three gate on the same `getMissionConfigValue` check.
