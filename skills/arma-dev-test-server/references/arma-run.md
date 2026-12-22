## What arma-run does

`arma-run` (private repo `uksf/arma-run`, checkout `<repos>/arma-run`) boots an Arma 3 dedicated server from the modset, runs your SQF, stops the server cleanly, and writes a report. It needs no UKSF API and no JWT in its default `direct` mode. Its `README.md` is the reference for every manifest field and every `run.*` call. This page covers the common cases.

The runner takes one host lock, so runs queue. A run waits for the lock only for a short time and then fails with the holder's PID. Wait for that PID, then run again.

## First use on a machine

1. Clone `uksf/arma-run`. If you have no access, ask the user. Without it, use the visual client or read the source, and say so.
2. Write the machine config from `config.example.json`, at the path that the `arma-run` README gives. Direct mode needs these fields:

```json
{
  "serverExe": "<arma>/arma3server_x64.exe",
  "clientExe": "<arma>/arma3_x64.exe",
  "modRoot": "<modset>",
  "mods": ["@CBA_A3", "@CUP_Terrains_Core", "@CUP_Terrains_Maps", "@CUP_Terrains_Maps_2", "@CUP_Units", "@CUP_Vehicles", "@CUP_Weapons", "@JBad", "@uksf", "@uksf_ace", "@uksf_acre2", "@uksf_air", "@uksf_dependencies"],
  "artifactDir": "<a folder outside every git checkout>",
  "hcName": "Jarvis",
  "templatePbo": "<arma>/MPMissions/UKSFTemplate.VR.pbo",
  "mode": "direct"
}
```

API mode also needs `mongo.bin` and `api.dll` or `api.exe`.

## Run one SQF probe

1. Copy `<skill-directory>/probe/` to a folder in your scratch directory, one folder per probe.
2. Write your SQF in `probe.sqf`. The last expression is the result. The script receives `[_run, _case, _payload]`, runs scheduled, and can use `sleep` and `waitUntil`.
3. Start it detached: `node bin/arma-run.js suite <probe folder> --deadline 600` from the `arma-run` checkout. A trivial probe with the full modset takes about 2.5 minutes from start to report.
4. Read `<artifactDir>/runs/<runId>/results/probe.json` for the result and `results/rows.txt` for the logged rows. `report.json`, `summary.txt`, and the archived RPTs are in the same run folder.

The run fails when any SQF script error appears in a log. The report names the role, the file, and the line. `summary.txt` ends the run output with `PASS` or `FAIL`.

### Return a small value, log a large one

The server writes the result on one RPT line, and Arma cuts a line at about 1,000 characters. Return a count or a short array. For more data, log one short line per item and let the scenario collect the lines:

```sqf
diag_log text format ["[PROBE] %1", configName _x];
```

The template scenario writes every `[PROBE]` line to `results/rows.txt`. In addon code use the CBA logging macros, never `diag_log`.

### Read a value from another machine or the player

- Headless client: set `"hcCount": 1` in the manifest and call `run.sqf('probe', { role: 'hc:1' })`.
- Player: set `"player": true`. On Windows also set `"requiresRealPlayer": true`, which starts a real `arma3_x64` client.
- Several steps in one boot: add more `.sqf` files and more `run.sqf` calls. One boot costs far more than one call, so put related probes in one scenario.

### Keep the persistence key empty

`"persistenceKey": ""` makes the mission run without a save, so the stop is quick. With a key and no API, the server waits two minutes to deliver its save, and the run takes about three minutes longer.

## Test a worktree change with the worktree's build

A run loads the modset unless you replace an entry. To test a change in a git worktree:

1. In the worktree, run `hemtt build`. It writes `<worktree>/.hemttout/build`. Do not run `hemtt dev` in a worktree: it repoints the shared `<arma>/u/<mod>` link at the worktree.
2. Check that `<worktree>/.hemttout/build/addons/` holds the PBO under test, newer than your last source edit. If the change touches the Rust extension, check that the build holds the rebuilt DLL too.
3. Copy your machine config to your scratch folder and replace that repo's entry in `mods` with the absolute path `<worktree>/.hemttout/build`. Pass it with `--config <file>`. An absolute entry is used as it is; the others stay relative to `modRoot`.
4. After the run, read the mod list at the top of the archived server RPT. Keep the result only when the mod under test shows the path from step 3. Any other path means the run tested the wrong build: discard the result.

Do not pass an `<arma>/{u,z}/<name>` junction as a mod. A server on another drive cannot follow it, and the mod is skipped without an error.

## CBA settings in a run

- Server level: the runner copies `<arma>/userconfig/cba_settings.sqf` and uses an empty file when the install has none.
- Mission level: the settings come from `templatePbo`.

Before you report a setting value as a defect, check which of the two files the run loaded. Otherwise read the forced value from the modpack `cba_settings.sqf`. `['<setting>'] call CBA_settings_fnc_priority` returns the level that supplied the value.

## When a run fails

| Report says | Do this |
|---|---|
| `script error` with a file and line | Fix the SQF. Search the whole script for the same mistake before you run again. |
| `lost` or a step timeout | The script never returned. Read the server RPT for `Error in expression`, then raise `timeoutSeconds` only if the script is still working. |
| A survivor with a role and PID | The host slot is blocked until that process exits. Run `node bin/arma-run.js cleanup <runId>`. Never kill a server by name. |
| The host lock is held | Another run is live. Wait for the PID in the message. |

## SQF habits that hold up in a probe

1. A fired handler does not see your local variables. Store the projectile in a global variable.
2. To lock a missile, set `ace_missileguidance_target` and `ace_missileguidance_vanilla_target` on the pilot, every crew member, and the launcher.
3. To hold an AI shooter still, disable only `TARGET`, `AUTOTARGET`, and `AUTOCOMBAT`. `disableAI "ALL"` stops `fire` from working.
4. If `fire` with a magazine does nothing, try each magazine, then `fire` with none.
5. To pin geometry, use a per-frame handler at 0.05 s and record the smallest distance.
6. If a config side is wrong for the scenario, use `createVehicleCrew` and then `joinSilent`.
7. Never call `isNull` on a hashmap. It stops the script. `deleteVehicle objNull` is safe.
8. Log each iteration as it happens, so a run that dies still leaves its rows in the RPT.
9. To compare two guidance builds, count changes of `missileTarget`, not the nearest impact, when the target and the decoy sit within one fuze radius.
