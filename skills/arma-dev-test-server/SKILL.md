---
name: arma-dev-test-server
description: "Use when verifying Arma 3 behaviour ingame. Two harnesses: a synthetic dedicated server for SQF results (config reads, function returns, command behaviour), and a real windowed client that runs SQF and returns screenshots for anything visual (models, textures, UVs, animations, particles, lights, UI). Use instead of asking the user to launch Arma and look. Also use for a headless client (HC), a dedicated-server multiplayer rig, or a repro, soak, or reload run against a Dev, RC, or Release build, before any hemtt command (dev, build, check, utils pbo, paa convert, config derapify), before you unpack or extract a PBO (hemtt utils pbo, ExtractPbo) or download a Workshop mod (steamcmd workshop_download_item), and in any git worktree of an Arma mod repo."
---

# Arma Dev Test Server and Visual Client

Two harnesses. Pick by what the check needs:

| Need | Harness | Time |
|---|---|---|
| A value: config, function return, command result, server-side state | Dev-run server (below) | about 60 s |
| A picture: model, texture, UV, animation, particles, lights, HUD/UI, camera | Visual client, `references/visual-client.md` | 25 s vanilla, about 95 s full modpack |

The server cannot show rendering, and its launch-position and similar visual-space measurements can be wrong (an F-35 control gave centred launch points). If the answer is "how does it look", use the visual client, read the shots, and only then ask the user for a player check.

## What each harness needs

- **Visual client:** an Arma 3 client and the scripts in `<repos>/modpack/dev_harness/client`. It needs no API. Set `ARMA` to `<arma>`. The bundled `client/mods/dev*.txt` presets list one maintainer's paths, so run vanilla or pass your own mod list built from `<modset>`.
- **Dev-run server:** the UKSF API (`uksf/api`) running locally at `http://localhost:5500` with its own MongoDB and an Arma 3 dedicated server install, plus `<jwt-minter>` to sign an admin JWT with that local API's signing key. The checked-in helpers `submit.js` and `poll.js` still read the JWT, the probe, the mod list, and the output from one maintainer's fixed paths, and `poll.js` always uses port 5500. Until a portable runner replaces them, only a maintainer can use them as they are. Anyone else calls the `/dev-run` endpoints in `references/api-endpoint-reference.md` directly with their own token and paths. If the user has no local API, the dev-run server is not available: use the visual client or read the source, and say so.

## Prove a tuning change before you commit it

A tuning change is an edit to SQF or config values, such as `fnc_uavLook.sqf`, `fnc_parkHold.sqf`, `CfgA400.hpp`, or `Flight.hpp`. Before you build it, write the hypothesis and the measurement that would confirm it. Keep the change uncommitted in the working tree until a repeatable harness test passes: several runs, plus a real-fire test when damage is involved. Do not commit it or report it to the supervisor as done before that test passes. If the test disagrees, discard the working-tree change.

## Dev-run server

Trigger an SQF run on a synthetic Arma 3 test server without launching the game.

## When to use

- Verifying SQF behaviour where the alternative is asking the user to launch Arma 3
- Reading config values, testing function returns, smoke-testing newly-added commands
- Inspecting CBA hashmap contents, walking config inheritance, anything that runs to completion without player input

## When NOT to use the server

- Rendering, UI or camera checks: use the visual client.
- Key input and real vehicle controls: neither harness drives input yet.
- Long-running SQF (>5 min) — server-side timeout default 300 s, max 900 s

## How it works

1. POST `{ sqf, mods }` to `http://localhost:5500/dev-run` with admin JWT (see Auth below).
2. API spawns a synthetic-VR Arma 3 server with the given mods. Your SQF runs in `postInit`.
3. Your SQF posts a single result via `[<value>] call uksf_dev_fnc_postResult;`. The Rust extension chunks the stringified value to the API and exits the process.
4. API watcher sees process exit → record marked `Success`.
5. Poll `GET /dev-run/{runId}/status`; when status ≠ `Running` (1), fetch full record at `GET /dev-run/{runId}`.

Constraints:
- 1 s `callExtension` budget per call — chunking happens inside `uksf_dev_fnc_postResult`, don't roll your own.
- 16 MB total result cap. ≤1 MB stored inline; 1–14 MB written to disk; >14 MB rejected with `FailedTooLarge`.
- 4096 chars per log line (server truncates with `[...]`); 10 000 log entries max (`logsTruncated: true` set if exceeded).
- Single concurrent run across config-export + dev-run (`409 AlreadyRunning` if held). The gate releases when the spawned arma3server process exits or the wall-clock timeout fires — see `references/sqf-idioms.md` for stuck-gate recovery.

## Headless clients and dedicated-server rigs

HC and multiplayer checks are in scope. If an HC does not join, extend the harness. Do not report "no repro" for a bug that needs an HC.

- For an HC on the dev-run server, add `headlessClients` to the `POST /dev-run` body. See `references/api-endpoint-reference.md`.
- For a custom rig, extend the lifecycle harness (`dev_harness/lifecycle/run.js` and `dev_harness/lifecycle/lib/arma.js`). It is the reference implementation of a server with connected clients. The API's own server and HC launch arguments are in `GameServerHelpers.cs` in the UKSF API repo. Copy arguments from these two sources. Do not guess them.
- Launch an HC as `arma3server_x64.exe -client -localhost=127.0.0.1 -connect=localhost` plus the mod list.
- A client with `-filePatching` fails with `Couldn't connect, giving up.` unless the server config sets `allowedFilePatching` to a value that admits that client. The working value is not recorded here: read it from the server config that the lifecycle harness writes, or from `GameServerHelpers.cs`, and record it in this line. Otherwise drop `-filePatching` from the client.
- In a multiplayer rig, launch a player client that must join the dedicated server through Steam (`steam.exe -applaunch 107410 <args>`). There, a direct `arma3_x64.exe` launch failed with `SteamAPI initialization failed`. This rule covers only the rig: the visual client starts `arma3_x64.exe` directly with no server, as `references/visual-client.md` says. Take the Steam path from the lifecycle harness, not a hard-coded path. Killing the Steam-launched client failed with `Access is denied`, so give the focus guard a run token, and ask the user to close that window.
- On an HC, `profileName` returns the lobby slot name from the mission (for example `Jarvis` or `TheVision`), not the `-name=` launch argument. Branch HC-side SQF on the slot name.
- If the HC exits or gives up, read its RPT and compare its command line with the lifecycle harness before you change anything else.

## Auth

Admin JWT required for the API you call. Mint it with `<jwt-minter>` from the local-setup values (`uksf-setup` skill). The minter needs the API's signing secret, so it is never in git. If no minter is set, stop and report; do not search the disk for one, and do not ask for credentials in chat. Re-mint on 401 / `IDX10223`.

## References

- `references/api-endpoint-reference.md` — endpoint shapes, the status enum, mod paths on this machine, the default mods list. Read before constructing a POST or interpreting a response.
- `references/sqf-idioms.md` — SQF idioms for posting a result, the retrieval/polling pattern, failure modes, stuck-gate recovery, RPT location, CBA settings injection. Read while writing the SQF payload or diagnosing a failed run.
- `references/reusable-harness.md` — the `dev_harness/` CLI scripts and the locked-in idioms baked into `harness_template.sqf`. Read before scripting a batch of runs instead of a one-off POST.
- `references/visual-client.md` — the visual client: command, test helpers, camera framing, screenshots, contact sheets, and the rules for running beside other sessions' Arma clients. Read before any visual check.

## Keep Arma off the user's screen

Every script that launches an Arma process (client, server, or HC) must run the shared focus guard in `dev_harness/lib/`. The visual client and the lifecycle harness already do. A new harness starts it like this:

```js
const { startFocusGuard } = require('../lib/focus-guard');
const guard = startFocusGuard({ token: `myrun-${runId}`, log: path.join(out, 'focus.log') });
guard.track([child.pid]);
process.on('exit', guard.stop);
```

- Scope the guard to this run only. Pass the PIDs you launched with `track()`, and put a token that is unique to the run in the Arma command line, such as a temporary mod folder name or an unused `-myRun=<id>` argument. The token catches a Steam relaunch, where the game process is not your child. Never match a profile name or `arma3_x64` in general: that also matches other sessions' runs and the user's own game.
- The guard minimises every visible window of those processes, including modal warning boxes. When a window takes focus, it gives focus and the cursor back to the user. A minimised Arma with `-noPause` keeps running SQF, and `screenshot` still writes the full rendered frame.
- Input that needs focus (`SendInput` scan codes) cannot work under the guard. `PostMessage` input does not reach Arma. Ask the user for a time slot before any real-input test.

## Do not

- Don't build a new test setup (a mod clone, a scratch `@mod` folder, a copied install) without the user's approval when it is over about 1 GB or outside the task's own directories. First check that `<modset>` holds the latest Dev build, then overwrite the files under test in that existing install, such as a PBO in `<modset>/@uksf_dependencies`.
- Don't guess an Arma path, such as an install, a repo, the uksf-patcher exe, or a mod copy. Take it from the local-setup values (`uksf-setup` skill).
- Don't manually craft chunked extension calls — `uksf_dev_fnc_postResult` is the contract.
- Don't launch a repro, soak, or harness run before you state its test target in chat: the build or modset (worktree build, Dev, RC, or Release), why, and the evidence. For a crash repro, the evidence is the modset that the crashed session or the players' clients loaded, from its RPT or mod list. For a release candidate, the whole modpack ships, so test the candidate, never the current Release. Run only the runs the user approved. If the user says a build is out of date or not to test there, stop every run on it and do not relaunch it. For a worktree change, the target is the worktree's build, never the base build. The `mods` list needs that local `@uksf` build for the dev helpers: run `hemtt build` there and pass `<worktree>/.hemttout/build`, as `references/api-endpoint-reference.md` "Test a worktree change with the worktree's build" says. Before you launch the Dev game server for a worktree test, read its stored `@uksf` mod path and check that it is the current worktree's build, not the base or a deleted worktree. The API writes its cached server record back on launch, so a direct Mongo `gameServers` edit does not hold. The 2026-10-20 fix used `POST /gameservers/{id}/mods` with the full server object.
- Don't run an old local `hemtt.exe` copy, such as one in `<repos>`. HEMTT 1.7.0: `build` fails on newer macro math (`Expected [Semicolon]`) and it has no `utils` subcommand. Run `hemtt` from PATH and check that `hemtt --version` is 1.22 or newer before you blame the build.
- Don't unpack a PBO with `hemtt utils pbo` or Mikero `ExtractPbo`, and don't write your own unpacker. `hemtt utils pbo unpack` can extract nothing with exit 0 and fails with `failed to fill whole buffer` on LZSS-compressed entries such as `cba_settings.sqf`. `ExtractPbo` can exit 1 with no output, and without arguments it waits for a keypress. Run `node <skill-directory>/scripts/pbo-extract.mjs <file.pbo> <outdir>`. `<outdir>` must not exist yet. It decodes LZSS entries, writes `$PBOPREFIX$`, prints each file, and exits 1 when it writes no file or a checksum fails.
- Don't trust the exit code of `hemtt utils paa convert` or `hemtt utils config derapify`. Both exit 0 when they write nothing. `paa convert` over an existing `.paa` logs `ERROR Output file already exists` and keeps the old file. `config derapify <file>` without an output path prints nothing. Remove the existing target first, always pass an explicit output path (`hemtt utils config derapify <in> <out>`), then run `ls -l <out>` and check that the file exists with a fresh modification time.
- Don't download an Arma 3 Workshop item with `steamcmd +login anonymous workshop_download_item 107410 <id>`. Arma 3 Workshop items need an account that owns Arma 3, so the anonymous login fails with `Download item failed`. To read a mod, use its source repository (upstream GitHub, or `BUILD_PATH_SOURCES` as the `sqf-command-lookup` skill says), or a copy that is already on disk, such as the local Workshop folder.
- Don't remove a worktree while the shared `Arma 3/u/<mod>` link points at its `.hemttout/dev`. First run `hemtt dev` in the main checkout (`<repos>/<repo>`), then check that the link resolves to `<repos>/<repo>/.hemttout/dev`. If that fails with os error 32, a process holds `.hemttout/dev` open: find and stop only that process (Sysinternals `handle.exe .hemttout` names it), then rerun.
- Don't post a result more than once — the extension exits the process on the first finish.
- Don't try to make server SQF interactive (input prompts, dialogs) — there's no player client there.
- Don't kill `arma3_x64` by name. Other sessions and the user run clients too. Kill only the PID you started.
- Don't embed `compileFinal "..."` or another nested SQF string literal. The launcher wraps your code in `compileFinal "<escaped>"` with single-pass `"` to `""` escaping, which corrupts an inner `""` pair. For dynamic code, use `compile` on a `format` expression.
- Don't start a long run (visual client, `submit.js` batch) until every engine command in the script is proven to exist. First post this lookup from a dev-run: `[['cmdA', 'cmdB'] select { private _cmd = _x; ['n:', 'u:', 'b:'] findIf { supportInfo (_x + _cmd) isNotEqualTo [] } < 0 }] call uksf_dev_fnc_postResult;`. It queries the nular, unary, and binary prefixes by name, because the `*:` wildcard reports real commands as missing. A `[]` result clears the preflight. The lookup can also list real commands, so run each listed command in the harness that shows its effect and read the effect back: a dev-run for a state change, a short visual-client probe for a camera or rendering command. For `positionCameraToWorld`, move the camera to a known position and check that the returned position moves with it. A confirmed effect clears that name. A failed or unread effect blocks the long run. A setter does not prove its `get` getter exists. After any script error, search the whole script for sibling commands and fix them all before you relaunch.
- Don't submit empty/sparse mods lists — minimum is the full default set in `references/api-endpoint-reference.md`, with the build under test in its repo's slot.
