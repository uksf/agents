## SQF idioms

The launcher generates a wrapper that defines `uksf_dev_runId` and runs your SQF. Your SQF calls `[<value>] call uksf_dev_fnc_postResult;` to ship a result. If you forget to post, the wrapper posts `nil` so the run still completes cleanly.

**Use single quotes for SQF string literals** to avoid escape grief — the launcher wraps your code in `compileFinal "<escaped>"` with single-pass `"` → `""` escaping. Single-quoted strings pass through cleanly; double-quoted strings work but you can't nest them.

### Single result value

```sqf
private _result = createHashMapFromArray [
    ['unitCount', count allUnits],
    ['worldName', worldName]
];
[_result] call uksf_dev_fnc_postResult;
```

### Incremental logs + final result

```sqf
['walking CfgVehicles...'] call uksf_dev_fnc_logLine;
private _classes = "true" configClasses (configFile >> 'CfgVehicles');
[format ['found %1 classes', count _classes]] call uksf_dev_fnc_logLine;
private _names = _classes apply { configName _x };
[_names] call uksf_dev_fnc_postResult;
```

### Inspect a CBA hashmap

```sqf
private _map = missionNamespace getVariable ['uksf_persistence_sessionData', createHashMap];
private _summary = createHashMapFromArray [
    ['keys', keys _map],
    ['count', count _map]
];
[_summary] call uksf_dev_fnc_postResult;
```

## Retrieval pattern

```
1. POST /dev-run → grab runId
2. Loop GET /dev-run/{runId}/status every 5–10 s until status ≠ 1 (Running) and ≠ 0 (Pending)
3. GET /dev-run/{runId} → parse the record (or text/plain file if spilled to disk)
4. The result string is whatever the SQF passed to `str` — parse client-side
```

Typical full cycle takes 30–60 s for trivial work, 60–120 s with full mod stack (cold start + addon init dominate).

## Failure modes

| Status | Cause | Action |
|---|---|---|
| 3 `FailedNoOutput` | Process exited before posting | Check `logs[]` and RPT (`<server-profiles>/DevRun_<shortId>/arma3server_x64_*.rpt`). Grep `Error in expression`, `Undefined variable`. Partial `logs[]` / RPT lines up to the kill are still usable. |
| 4 `FailedTimeout` | Wall-clock timeout, **or** spawned SQF died on a runtime error without posting | First grep RPT for `Error in expression` (silent script death burns the full timeout). Else bump `timeoutSeconds` or `POST /dev-run/internal/{runId}/finish`. Smoke-test harness changes with 1 short run before long volleys. |
| 5 `FailedLaunch` | API restart killed an in-flight run | Re-trigger. Prior record/logs are lost unless already in RPT. |
| 6 `FailedTooLarge` | Result >14 MB | Aggregate or page; not for bulk dumps |
| 400 `BadModPaths` | Mod path missing on disk | Fix paths; `hemtt dev`/`build` may be stale |
| 409 `AlreadyRunning` | Gate held | See Stuck-gate recovery below |

## Stuck-gate recovery

1. `POST http://localhost:5500/dev-run/internal/{runId}/finish` (no auth). Releases gate when the process is tracked **or** when the record is gone but the gate still holds that runId.
2. If status is 404 for the runId but 409 still names it: call finish with that runId anyway (orphan release).
3. Do not kill other `arma3server` processes, such as a running Dev server. Only DevRun profiles are fair game via finish.
4. API restarts clear the in-memory gate; expect occasional status 5 / 404 during other local API work — re-submit.

## RPT location

The server RPT is `<server-profiles>/DevRun_<shortId>/arma3server_x64_<timestamp>.rpt`. `SERVER_PATH_PROFILES` is a lifecycle variable in the API's `variables` collection, not a shell environment variable, so use the literal path from the local-setup values. A local cleanup script can move old RPTs elsewhere; the local-setup values name that folder if one exists. Player connect and kick lines go only to the `logFile` that `server.cfg` names, never to the RPT. Mission file lives at `<arma>/MPMissions/DevRun_<shortId>.VR/`.

## CBA settings injection

`DevRunLauncher` in `uksf/api` copies each CBA settings file when its source exists, and skips it when the source is missing:

- **Server-level**: `<MODPACK_REPO_PATH>/cba_settings.sqf` → `<SERVER_PATH_DEV>/userconfig/cba_settings.sqf` (overwritten each run)
- **Mission-level**: `<MODPACK_REPO_PATH>/UKSFTemplate.VR/cba_settings.sqf` → `<mission>/cba_settings.sqf`

Both are read by CBA on init. Mission overrides server. The synthetic `description.ext` declares `cba_settings_hasSettingsFile = 1;` — this flag is **required** for CBA to load the mission file (gated via `getMissionConfigValue [cba_settings_hasSettingsFile, false]` in CBA's `initSettings.inc.sqf`).

Verify load priority via `['<setting>'] call CBA_settings_fnc_priority` returning `"server"` or `"mission"`. CBA's `_fnc_get` only resolves *registered* settings — settings from mods not in your mod list return `any`.
