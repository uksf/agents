---
name: arma-dev-test-server
description: "Use when verifying Arma 3 behaviour ingame. Two harnesses: arma-run, a private dedicated server for SQF results (config reads, function returns, command behaviour), and a real windowed client that runs SQF and returns screenshots for anything visual (models, textures, UVs, animations, particles, lights, UI). Use instead of asking the user to launch Arma and look. Also use for a headless client (HC), a dedicated-server multiplayer rig, or a repro, soak, or reload run against a Dev, RC, or Release build, before any hemtt command (dev, build, check, utils pbo, paa convert, config derapify), before you unpack or extract a PBO (hemtt utils pbo, ExtractPbo) or download a Workshop mod (steamcmd workshop_download_item), and in any git worktree of an Arma mod repo."
---

# Arma Dev Test Server and Visual Client

Two harnesses. Pick by what the check needs:

| Need | Harness | Time |
|---|---|---|
| A value: config, function return, command result, server-side state | `arma-run`, `references/arma-run.md` | about 3 min with the full modset |
| A picture: model, texture, UV, animation, particles, lights, HUD/UI, camera | Visual client, `references/visual-client.md` | 25 s vanilla, about 95 s full modpack |

The server cannot show rendering, and its launch-position and similar visual-space measurements can be wrong (an F-35 control gave centred launch points). If the answer is "how does it look", use the visual client, read the shots, and only then ask the user for a player check.

## What each harness needs

- **Visual client:** an Arma 3 client and the scripts in `<repos>/modpack/dev_harness/client`. It needs no API. Set `ARMA` to `<arma>`. The bundled `client/mods/dev*.txt` presets list one maintainer's paths, so run vanilla or pass your own mod list built from `<modset>`.
- **`arma-run`:** a checkout of the private repo `uksf/arma-run` at `<repos>/arma-run`, a machine config, an Arma 3 install, and `<modset>`. It needs no UKSF API. If the user has no access to the repo, use the visual client or read the source, and say so.

## Prove a tuning change before you commit it

A tuning change is an edit to SQF or config values, such as `fnc_uavLook.sqf`, `fnc_parkHold.sqf`, `CfgA400.hpp`, or `Flight.hpp`. Before you build it, write the hypothesis and the measurement that would confirm it. Keep the change uncommitted in the working tree until a repeatable harness test passes: several runs, plus a real-fire test when damage is involved. Do not commit it or report it to the supervisor as done before that test passes. If the test disagrees, discard the working-tree change.

## Run SQF on a server with arma-run

1. Copy `<skill-directory>/probe/` to a folder in your scratch directory.
2. Write the SQF in `probe.sqf`. Its last expression is the result.
3. Run `node bin/arma-run.js suite <folder> --deadline 600` from `<repos>/arma-run`, detached.
4. Read `results/probe.json` and `results/rows.txt` in the run folder that the output names.

Read `references/arma-run.md` before the first run. It covers the machine config, large results, a headless client or player, a worktree build, and failed runs.

Use it for config values, function returns, command results, hashmaps, and any server, headless client, or player behaviour that SQF can read. Do not use it for rendering, UI, or camera checks. Neither harness drives key input or real vehicle controls.

## Headless clients and players

HC and multiplayer checks are in scope. If an HC does not join, fix the suite or `arma-run`. Do not report "no repro" for a bug that needs an HC. `arma-run` starts the server, up to two HCs, and a player, and it owns their launch arguments. Do not write a new launcher.

- The modpack's own suites are in `<repos>/modpack/tests/`. Start from the closest one: `lifecycle`, `admission`, `persistence`, `capture`, or `statistics`.
- On an HC, `profileName` returns the lobby slot name from the mission (for example `Jarvis` or `TheVision`), not the `-name=` launch argument. Branch HC-side SQF on the slot name.
- If the HC exits or gives up, read its RPT in the run folder before you change anything else.

## References

- `references/arma-run.md`: set up the runner, run a probe, return large data, add an HC or player, test a worktree build, and diagnose a failed run. Read before any server run.
- `references/visual-client.md` — the visual client: command, test helpers, camera framing, screenshots, contact sheets, and the rules for running beside other sessions' Arma clients. Read before any visual check.

## Keep Arma off the user's screen

Every script that launches an Arma process (client, server, or HC) must run the shared focus guard in `dev_harness/lib/`. The visual client already does. A new harness starts it like this:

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
- Don't launch a repro, soak, or harness run before you state its test target in chat: the build or modset (worktree build, Dev, RC, or Release), why, and the evidence. For a crash repro, the evidence is the modset that the crashed session or the players' clients loaded, from its RPT or mod list. For a release candidate, the whole modpack ships, so test the candidate, never the current Release. Run only the runs the user approved. If the user says a build is out of date or not to test there, stop every run on it and do not relaunch it. For a worktree change, the target is the worktree's build, never the base build. Name it with an absolute mod path, as `references/arma-run.md` "Test a worktree change with the worktree's build" says. Before you launch the Dev game server for a worktree test, read its stored `@uksf` mod path and check that it is the current worktree's build. The API writes its cached server record back on launch, so a direct Mongo `gameServers` edit does not hold. Use `POST /gameservers/{id}/mods` with the full server object.
- Don't run an old local `hemtt.exe` copy, such as one in `<repos>`. HEMTT 1.7.0: `build` fails on newer macro math (`Expected [Semicolon]`) and it has no `utils` subcommand. Run `hemtt` from PATH and check that `hemtt --version` is 1.22 or newer before you blame the build.
- Don't unpack a PBO with `hemtt utils pbo` or Mikero `ExtractPbo`, and don't write your own unpacker. `hemtt utils pbo unpack` can extract nothing with exit 0 and fails with `failed to fill whole buffer` on LZSS-compressed entries such as `cba_settings.sqf`. `ExtractPbo` can exit 1 with no output, and without arguments it waits for a keypress. Run `node <skill-directory>/scripts/pbo-extract.mjs <file.pbo> <outdir>`. `<outdir>` must not exist yet. It decodes LZSS entries, writes `$PBOPREFIX$`, prints each file, and exits 1 when it writes no file or a checksum fails.
- Don't trust the exit code of `hemtt utils paa convert` or `hemtt utils config derapify`. Both exit 0 when they write nothing. `paa convert` over an existing `.paa` logs `ERROR Output file already exists` and keeps the old file. `config derapify <file>` without an output path prints nothing. Remove the existing target first, always pass an explicit output path (`hemtt utils config derapify <in> <out>`), then run `ls -l <out>` and check that the file exists with a fresh modification time.
- Don't download an Arma 3 Workshop item with `steamcmd +login anonymous workshop_download_item 107410 <id>`. Arma 3 Workshop items need an account that owns Arma 3, so the anonymous login fails with `Download item failed`. To read a mod, use its source repository (upstream GitHub, or `BUILD_PATH_SOURCES` as the `sqf-command-lookup` skill says), or a copy that is already on disk, such as the local Workshop folder.
- Don't remove a worktree while the shared `Arma 3/u/<mod>` link points at its `.hemttout/dev`. First run `hemtt dev` in the main checkout (`<repos>/<repo>`), then check that the link resolves to `<repos>/<repo>/.hemttout/dev`. If that fails with os error 32, a process holds `.hemttout/dev` open: find and stop only that process (Sysinternals `handle.exe .hemttout` names it), then rerun.
- Don't kill `arma3_x64` by name. Other sessions and the user run clients too. Kill only the PID you started.
- Don't start a long run (visual client or a long suite) until every engine command in the script is proven to exist. First return this lookup from a probe: `['cmdA', 'cmdB'] select { private _cmd = _x; ['n:', 'u:', 'b:'] findIf { supportInfo (_x + _cmd) isNotEqualTo [] } < 0 }`. It queries the nular, unary, and binary prefixes by name, because the `*:` wildcard reports real commands as missing. A `[]` result clears the preflight. The lookup can also list real commands, so run each listed command in the harness that shows its effect and read the effect back: an `arma-run` probe for a state change, a short visual-client probe for a camera or rendering command. For `positionCameraToWorld`, move the camera to a known position and check that the returned position moves with it. A confirmed effect clears that name. A failed or unread effect blocks the long run. A setter does not prove its `get` getter exists. After any script error, search the whole script for sibling commands and fix them all before you relaunch.
