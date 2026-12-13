---
title: "DevRun loads cba_settings.sqf only when the API finds the modpack copy"
summary: "DevRunLauncher copies modpack cba_settings.sqf to SERVER_PATH_DEV userconfig and the mission when each source exists; a missing source gives addon defaults, not UKSF forced values."
---
# DevRun loads cba_settings.sqf only when the API finds the modpack copy

The UKSF servers load the modpack `cba_settings.sqf`, so its `force force` values apply there. `DevRunLauncher` in `uksf/api` copies the same settings into a DevRun on each launch, and each copy happens only when its source file exists:

- Server level: `<MODPACK_REPO_PATH>/cba_settings.sqf` goes to `<SERVER_PATH_DEV>/userconfig/cba_settings.sqf`, overwritten each run.
- Mission level: `<MODPACK_REPO_PATH>/UKSFTemplate.VR/cba_settings.sqf` goes into the mission as `cba_settings.sqf`. The synthetic `description.ext` sets `cba_settings_hasSettingsFile = 1`, which CBA needs to read it.

When a source file is missing, that level gets no copy, and a runtime read shows the addon default, not the UKSF value. A visual client run outside the API gets neither copy.

History: before the API copied these files, a DevRun on 2026-11-18 read `comspec_atak_native_local_only=false` and `comspec_atak_native_mpu_voice=true`, while the modpack forces `true` and `false`. The servers were correct.

Before you report a runtime setting value from a DevRun as a defect, check that `MODPACK_REPO_PATH` points at a modpack checkout that holds both files. Otherwise, read the forced value from `cba_settings.sqf`.
