## Reusable harness (`<repos>/modpack/dev_harness/`)

| File | Purpose |
|---|---|
| `<jwt-minter>` | Not in this folder and not in git, because it needs the API's signing secret. Writes a 24h admin JWT for the dev-run API. Run on 401 / `IDX10223`. If no minter is set in the local-setup values, stop and report; do not search the disk for another minter. |
| `submit.js` | Maintainer only: it reads the JWT, default probe, ACE builds, and mod list from one maintainer's fixed paths. Others POST to `/dev-run` as `api-endpoint-reference.md` shows. `node submit.js [sqf] [ace=dev\|build\|base\|absPath] [timeoutSeconds] [worldName]`. Strips `//` and `/* */`. Default sqf `<scratch>/_temp_probe_sqf.txt`, ace=`dev`, timeout 600. Loads `@uksf` from `<repos>/modpack/.hemttout/dev` and `@uksf_air` from `<repos>/uksf_air/.hemttout/dev` unless `UKSF_MODPACK_DEV` or `UKSF_AIR_DEV` names another build directory. |
| `poll.js` | Maintainer only: fixed JWT path and port 5500. Others GET the run as `api-endpoint-reference.md` shows. `node poll.js <runId> [outPath]`. Retries on connection errors / 5xx / brief 404. Default out `<scratch>/_temp_result_<runId8>.json`. Exit 0 only on status 2. |
| `summarize.js` | `node summarize.js <result.json>` — log tail + results. |
| `aggregate.js` | `node aggregate.js <result.json>` — outcome tally by mode. |
| `harness_template.sqf` | A2A firing skeleton. Replace `<<SCENARIOS>>`, `<<LAUNCHER_TYPE>>`, `<<WEAPON>>`, `<<MAGAZINES>>`, `<<ITERATIONS>>`, `<<WAIT_S>>`. |

A maintainer on the machine those paths name runs:

```
<jwt-minter>
node <repos>/modpack/dev_harness/submit.js path/to.sqf build 900
node <repos>/modpack/dev_harness/poll.js <runId>
node <repos>/modpack/dev_harness/aggregate.js <scratch>/_temp_result_<id8>.json
```

Budget: cold mod load ~2–3 min; long multi-volley runs approach the 900 s cap — split runs. Local ACE A/B: copy a baseline build aside (`<scratch>/_temp_ace_baseline`), pass `ace=base` vs `ace=build`/`dev`.

### Lifecycle harness: server with connected clients

The lifecycle harness (`dev_harness/lifecycle/run.js` and `dev_harness/lifecycle/lib/arma.js`) launches a dedicated server with connected HC and player clients, with the focus guard. It is the reference for multiplayer and HC launch arguments. To test a bug that needs an HC, extend this harness or `submit.js` with its launch knowledge. Do not write a new launcher. The rig rules are in `SKILL.md` "Headless clients and dedicated-server rigs".

### Test the worktree's build, not the base

This applies to a maintainer's `submit.js`. With direct API calls, list the worktree's build directory in the request's mod list instead. `submit.js` loads the base builds unless an env var replaces them. To test a worktree change, build it as `api-endpoint-reference.md` "Test a worktree change with the worktree's build" says. Then set `UKSF_MODPACK_DEV` (modpack) or `UKSF_AIR_DEV` (uksf_air) to `<worktree>/.hemttout/build` in the same command as `submit.js`, and do the RPT check from that section. Setting both vars in one run is not verified: `submit.js` may honour only one build override.

```
UKSF_MODPACK_DEV=<worktree>/.hemttout/build node <repos>/modpack/dev_harness/submit.js path/to.sqf build 900
```

### Locked-in idioms (in `harness_template.sqf`)

These are non-obvious gotchas validated through prior debugging — change them only with reason:

1. **Race-safe wrapper** — `uksf_dev_resultPosted = true` BEFORE `[] spawn { ... }`, else the wrapper nil-fallback fires first.
2. **Fired EH via global** — `addEventHandler` ignores its 3rd arg; write projectile to `uksf_dev_probe_lastProj`. Hashmaps do not reach the EH.
3. **Lock injection** — set `ace_missileguidance_target` and `ace_missileguidance_vanilla_target` on pilot, all crew, and launcher.
4. **AI gating** — disable only `TARGET` / `AUTOTARGET` / `AUTOCOMBAT`. Never `disableAI 'ALL'` on the shooter (breaks `fire`).
5. **Magazine fallback** — try each mag, then bare `fire`. Some weapons need the matching mag class to dispatch.
6. **Sub-tick PFH @ 0.05s** — pin geometry; track min-distance for CPA scoring.
7. **`createVehicleCrew` + `joinSilent`** — override config crew side when the target unit's side is wrong for the scenario.
8. **Comment-strip** — `submit.js` strips `//` and `/* */` before POST.
9. **Incremental `logLine`** — log each iteration outcome with `uksf_dev_fnc_logLine` as it happens. `postResult` is summary only; killed runs keep `logs[]`/RPT, not an unposted result.
10. **Never `isNull` a HashMap** — script-killing error. `deleteVehicle objNull` is a safe no-op; guard objects, not state maps.
11. **Primary metric for seeker A/B** — `missileTarget` swap events over nearest-impact when target/distractor sit inside fuze radius of each other. A slot with identical outcomes on both builds is a scenario artifact, not a code delta.

### Per-run vs scaffold split

| Constant (scaffold) | Per-run (rewritten) |
|---|---|
| `<jwt-minter>`, `submit.js`, `poll.js`, mod list, JWT | The `_scenarios` array |
| Lock injection / fired-EH / AI gating / PFH idioms | Iteration count, wait window |
| Result HashMap → `uksf_dev_fnc_postResult` boilerplate | Damage thresholds, assertions |
| API CBA-injection (server-side, in `DevRunLauncher.cs`) | Launcher/weapon classnames |
