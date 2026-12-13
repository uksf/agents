## Endpoint shapes

```
POST /dev-run                              [Permissions(Admin)]
body: {
  "sqf": "<sqf source>",
  "mods": ["<absolute path>", "..."],
  "timeoutSeconds": 300,                   // optional, default 300, max 900
  "headlessClients": 0                     // optional, 0 to the API maximum; see TriggerDevRunRequest in DevRunController
}
202: { "runId": "<guid>" }
409: { "error": "AlreadyRunning", "runId": "<active>" }
400: { "error": "BadModPaths", "missingPaths": ["..."] }

GET /dev-run/{runId}/status                [Permissions(Admin)]
{ "runId", "status", "startedAt", "completedAt"?, "resultPreview"?, "failureDetail"? }

GET /dev-run/{runId}                       [Permissions(Admin)]
// Returns the full record (logs[] + result) when result is inline,
// or a text/plain file when result spilled to disk (>1 MB).

POST /dev-run/internal/{runId}/finish      [no auth — used by extension]
// Marks Success if record is Running; kills tracked process (watcher releases
// gate). If no process is tracked but the gate still holds this runId
// (orphaned hold), releases the gate immediately.
```

### Status enum

JSON serialises `status` as a **number**, not a string:

| Value | Name | Meaning |
|---|---|---|
| 0 | `Pending` | Created, waiting to launch |
| 1 | `Running` | Process spawned, awaiting result |
| 2 | `Success` | Result posted successfully |
| 3 | `FailedNoOutput` | Process exited without posting a result |
| 4 | `FailedTimeout` | Wall-clock timeout hit |
| 5 | `FailedLaunch` | API restart killed an in-flight run |
| 6 | `FailedTooLarge` | Result exceeded 14 MB cap |

## Mod paths

The `<placeholders>` below are the local-setup values from the `uksf-setup` skill.

Two mod sources exist:

- **Dev repo** (HEMTT release build, used by players): `<modset>/@*`
- **Local HEMTT dev build** (per-repo working copy, contains in-flight changes): `<repos>/<repo>/.hemttout/dev`

The local build is what `hemtt dev` produces from the repo working tree. It contains files the dev repo doesn't — most importantly the **dev addon** (`uksf_dev.pbo`, source at `<repos>/modpack/addons/dev/`), which provides `uksf_dev_fnc_postResult` and `uksf_dev_fnc_logLine`. The dev addon does **not** ship in the dev repo's `@uksf` and is **not** a separate `@uksf_dev` folder anywhere — it lives inside the local-build `<repos>/modpack/.hemttout/dev/addons/uksf_dev.pbo`.

**You MUST use a local build for `@uksf`**, because only a local build holds the dev addon. Otherwise the helper functions are undefined and the wrapper SQF errors with `Undefined variable in expression: uksf_dev_fnc_postresult`. The table lists the base builds. To test a worktree change, use the worktree's build instead: see "Test a worktree change with the worktree's build" below.

| dev-repo entry | base local-build path |
|---|---|
| `@uksf` (required for dev addon) | `<repos>/modpack/.hemttout/dev` |
| `@uksf_air` | `<repos>/uksf_air/.hemttout/dev` |
| `@uksf_ace` | `<repos>/ace/.hemttout/dev` |

(Extend this list when you discover more. Ask the user if a mod's local path is not in the local-setup values.)

**Do not use the `<arma>/{u,z}/<name>` junctions** — they point at the same `.hemttout/dev` folders, but an `arma3server_x64.exe` on another drive cannot traverse cross-drive junctions. The server skips the path silently, ACE/uksf_dev never load, and the run wedges on a `Warning Message: Addon 'X' requires addon 'ace_common'` popup or `Undefined variable: uksf_dev_fnc_postresult` once `postInit` runs. Always pass the real build directory, never a junction.

### Test a worktree change with the worktree's build

A run loads the base build unless you replace it. To test a change in a git worktree:

1. In the worktree, run `hemtt build`. It writes `<worktree>/.hemttout/build`. Do not run `hemtt dev` in a worktree: the shell policy refuses it, because it repoints the shared `Arma 3/u/<mod>` link at the worktree.
2. Check that `<worktree>/.hemttout/build/addons/` holds the PBO under test, newer than your last source edit. For a modpack worktree, also check that it holds `uksf_dev.pbo`. If `uksf_dev.pbo` is missing, stop and report. Do not fall back to the base build.
3. In the mods list, replace that repo's base entry with `<worktree>/.hemttout/build`.
4. After the run, read the mod list at the top of the RPT. Keep the result only when the mod under test shows the exact path from step 3. Any other path, such as the base build, another worktree, or a deleted worktree, means the run tested the wrong build: discard the result.

## Default mods list

Empty/insufficient mods cause hung runs. Use the full repo set unless you have a reason to drop entries:

```json
[
  "<modset>/@CBA_A3",
  "<modset>/@CUP_Terrains_Core",
  "<modset>/@CUP_Terrains_Maps",
  "<modset>/@CUP_Terrains_Maps_2",
  "<modset>/@CUP_Units",
  "<modset>/@CUP_Vehicles",
  "<modset>/@CUP_Weapons",
  "<modset>/@JBad",
  "<modset>/@uksf_dependencies",
  "<repos>/modpack/.hemttout/dev",
  "<modset>/@uksf_ace",
  "<modset>/@uksf_acre2",
  "<modset>/@uksf_air"
]
```

The `@uksf` slot must always be a local build, because `uksf_dev.pbo` lives there: the base `<repos>/modpack/.hemttout/dev`, or `<worktree>/.hemttout/build` when you test a modpack worktree change. Swap `@uksf_ace` or `@uksf_air` to a local build when you test in-flight changes in those repos: the base `<repos>/ace/.hemttout/dev` or `<repos>/uksf_air/.hemttout/dev`, or the worktree's `.hemttout/build`. Never submit an empty mods list — server starts but helper functions are undefined and the run wedges.
