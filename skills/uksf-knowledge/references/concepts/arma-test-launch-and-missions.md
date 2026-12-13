---
title: "Launching Arma test clients and test missions"
summary: "Rules for scripted Arma test runs: -init=playMission needs the exact folder with world suffix and fails silently otherwise, test clients need a non-elevated Steam and no -filePatching, dismiss the ACRE2 install dialog, API-launched test missions need ItemIDProvider nextID and a kept player group."
---
# Launching Arma test clients and test missions

The `arma-dev-test-server` skill runs the UKSF harnesses. This page holds the engine and launcher rules that those harnesses depend on, for when you build or debug a launch yourself. Settings in test runs are on [cba-settings](cba-settings.md). Config validation by spawning is on [arma-config-patching](arma-config-patching.md).

## Start a mission from the command line

`arma3_x64.exe ... -init=playMission['','\z\<prefix>\addons\main\<name>.<World>']` loads a mission packed in a mod PBO and starts it with no menus. The world comes from the folder suffix (`probe.VR`, `geom.Altis`), so `-world=` is not needed.

Warning: a wrong path fails silently. Arma starts, logs nothing about the mission, and exits after about 15 s with `Shutdown normally`.

1. Pass the full folder name with its world suffix. Never build the suffix in the launcher.
2. Before launch, check that `addons/main/<name>.<World>/mission.sqm` exists and that the built PBO contains `<name>.<World>\mission.sqm` (`grep -aF`).
3. Do not nest quoting across bash and PowerShell. Put the argument string in an environment variable and pass it with `Start-Process ... -ArgumentList $env:ARGS` in a single-quoted PowerShell command.
4. Count the run as started only when the new RPT contains `Mission directory: <path>`. If Arma exits first, report failure with the RPT tail.
5. Put `briefing = 0;` in `description.ext`, or the mission stops on the briefing map. Pass `-noPause -noPauseAudio`, or Arma stops rendering when its window loses focus.

## Start a multiplayer test client

An agent can start and close its own client only when Steam runs without admin rights and the agent launches `arma3_x64.exe` directly, not through `steam.exe -applaunch`.

- If Steam runs elevated, every game it starts is elevated. The agent shell is not, so `taskkill` returns `Access is denied`.
- If the agent starts `arma3_x64.exe` directly while Steam is elevated, the client logs `SteamAPI initialization failed`, and the server rejects it with `Error verifying client data. Type=3` and `IP Ban added to 127.0.0.1 for 0 seconds`.
- Check: `Get-Process steam` returns a readable `Path` when Steam is not elevated.
- Launch: `arma3_x64.exe -window -noPause -noSound -noSplash -skipIntro -name=<name> -profiles=<scratch> -connect=127.0.0.1 -port=<port> -password=<password> -mod=<server mod list>`, started detached.
- Do not pass `-filePatching` to a test client or headless client. The modded client stops trying to connect.
- When the loaded ACRE2 build differs from the last one that ran on the machine, the client shows a modal "ACRE2 Installation Success" dialog after `CallExtension loaded: ACRE2Steam`. The game thread stops, the RPT goes quiet, and the client never joins. This happens on every switch between a local ACRE2 build and the Dev mod set. Post `WM_CLOSE` to each top-level window whose title starts with `ACRE2` while the client loads. Modpack `dev_harness/lifecycle/lib/dismiss-acre.ps1` and `dev_harness/client/run.js` do this.
- A mission for a `-connect` client needs `skipLobby = 1; joinUnassigned = 0;` in `description.ext`.
- A `-connect` client with `skipLobby` cannot rejoin after `#restart`. The server drops it with `client's ticket has become invalid. Code: 6`. Close it and start a new client.

Verified 2026-10-10 during a lifecycle end-to-end stop test.

## Missions that the UKSF API launches

The UKSF API patches every mission it launches. `SqmReader.NextIdProperty` reads `nextID` from `class ItemIDProvider`, inside `EditorData` or at the top level, and `SqmPatcher` gives each generated ORBAT group and curator an id from that counter. A hand-written `mission.sqm` without `ItemIDProvider` starts the counter at 0, so generated slots reuse the ids of the mission's own entities.

Observed on the lifecycle harness mission (modpack `dev_harness/lifecycle/mission/mission.sqm`, 2026-10-11): with the headless-client slots first, a `-connect` client took a `HeadlessClient_F` slot, and the headless client then had no unit and never ran mission code. With a kept West group first, both clients stalled at client state 8 with no unit. After `nextID` was set above every entity id, both took their own slots.

Rules for a test mission the API launches:

1. Add `class ItemIDProvider { nextID=<highest id + 1>; };` inside `class EditorData` (Eden puts it there) or at the top level.
2. Put a player group first. `SqmPatcher` removes a group where every unit is playable, unless one of the group's child entities contains `@ignore` (case-insensitive). Add one non-playable unit to keep the group.
3. Put the `HeadlessClient_F` logic slots after the player group.

## Superseded pages

This page replaces: arma3-playmission-autostart, uksf-mission-patcher-needs-item-id-provider. It also holds the general client rules from the machine-specific local multiplayer test page, which stays private.
