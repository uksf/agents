# Visual client

`<repos>/modpack/dev_harness/client/` (modpack repo) runs SQF in a real, windowed Arma 3 client and returns its `[vclient]` log lines and screenshots. Read the shots yourself before you ask the user to look. It needs no server, no API and no extra mod. The test mission is packed into a temporary PBO mod.

## Run

```bash
ARMA=<arma> node <repos>/modpack/dev_harness/client/run.js test.sqf --mods <scratch>/mods.txt --sheet --timeout 420
```

- `--mods vanilla` (default) loads in about 25 s. For mods, pass a file with one mod folder per line, built from the folders in `<modset>` plus any local build such as `<repos>/uksf_air/.hemttout/dev`. A full UKSF set takes about 95 s. The bundled presets in `client/mods/` (`dev`, `dev-air`) list one maintainer's paths, so they work only on that machine.
- `--world VR` (default) or any world name, for example `Altis`. The player is hidden, parked on dry land under the camera, and kept at full oxygen. A player left in water drowns, and the engine blurs the view more and more even with damage off; if a run gets blurrier shot by shot, check where the player is. Place test objects yourself, and pick a clear spot on real terrain.
- `--sheet` writes `sheet.jpg`, a labelled grid of all shots. Read that one image first. Open single PNGs (full window resolution, about 3072×1638) only for detail. To build a custom grid or crop, run `<python> <repos>/modpack/dev_harness/client/sheet.py <out.jpg> <shot.png>... [--cols N] [--crop x0,y0,x1,y1]`, where `<python>` is the full path of a Python interpreter that you checked runs. Never run a bare `python` or a WindowsApps alias here. The output image comes first and needs a `.jpg` or `.png` extension; then list the PNG files.
- The command runs in the foreground. Exit 0 means the test reached `vc_fnc_done`. The result object prints over several lines at the end: `state` (`done`, `exited`, `hung` or `timeout`), `seconds`, `rpt`, `shots`. Do not parse the last line as JSON. Grep the `rpt` line for the RPT path. `hung` means Windows reported the window "Not Responding" for 45 s after the test started; the last `[vclient]` line shows where it stopped. Loading is never judged as hung (ACRE scans every PBO and the window blocks, longer on a cold disk cache); only `--timeout` ends a load that never finishes. The modpack needs ACRE (`uksf_loadorder` requires `acre_sys_gsa`), so do not drop `@uksf_acre2` from a preset. Shots taken before a failure are still returned. Output lines also include RPT `Error in expression`, `Cannot load` (missing texture or material) and `Warning Message` lines.
- Arma refuses screenshots once the profile's Screenshots folder holds 250 MB (about 16 full-size PNGs); `screenshot` then returns false and the RPT says "Cannot save file". The runner raises the cap and moves shots out during the run; a refused shot fails the run.
- If a run stalls once without a cause in the RPT, run it again before you debug. Clients have stalled when other sessions' clients were starting at the same time.

## Test file

The test runs scheduled once the player exists. HUD, radio and the player body are already hidden.

```sqf
private _v = createVehicle ["uksf_air_typhoon_raf", [100, 140, 0], [], 0, "CAN_COLLIDE"];
_v setDir 0;
uiSleep 4;                                              // model and textures stream in
format ["%1", getObjectTextures _v] call vc_fnc_log;    // values appear as [vclient] lines
{ _x params ["_n", "_az", "_el"]; [_v, _az, _el] call vc_fnc_orbit; _n call vc_fnc_shot }
    forEach [["front", 0, 10], ["left", 90, 5], ["rear", 180, 10], ["top", 0, 89], ["below", 160, -25]];
[_v, 180, 8, 7, 0.5] call vc_fnc_orbit; "nozzles" call vc_fnc_shot;   // 7 m away, zoomed in
call vc_fnc_done;                                       // required, or the run waits for --timeout
```

| Helper | Use |
|---|---|
| `[obj, az, el, dist(0), fov(0.75), settle(1.5)] call vc_fnc_orbit` | Looks at the object's centre. Azimuth is measured from the object's nose: 90 is its right side. Elevation is in degrees. `dist <= 0` frames the whole object. |
| `[eyeASL, targetASL or object, fov, settle] call vc_fnc_cam` | Free camera. For model-space points use `AGLToASL (_v modelToWorld [x, y, z])`. Model space is x right, y forward, z up, about the model centre, not the ground. |
| `"name" call vc_fnc_shot` | Writes `name.png` and logs `shot name true`. |
| `"text" call vc_fnc_log` | Writes a `[vclient] text` line. |
| `call vc_fnc_done` | Ends the run. |

`fov` is the `camSetFov` zoom: 0.75 is normal, 0.35 is a close-up. Each camera move waits `settle` seconds for LODs. Wait about 4 s after `createVehicle` before the first shot.

Anything SQF can set up appears in the shot: `animateSource`, `engineOn`, `setObjectTextureGlobal`, `setDate`, `setOvercast` plus `forceWeatherChange`, particle sources, `showHUD true`, and dialogs created with `createDialog`.

## Verification patterns

- **Before/after.** Run the same test file against two builds (copy each PBO into place, run, and pass a different `--out`). Build one sheet with the `sheet.py` command above and `--cols N`: build A in the first row, build B in the second.
- **UV and texture layout.** Swap the colour, normal and specular maps for a labelled checker (each cell named, with an "up" arrow) and a flat normal map. Uneven cell size means stretch. Mirrored labels mean mirrored UV islands, which make painted text read backwards. Use close-ups at `fov` 0.35 to read labels: at full-aircraft framing they are too small.
- **Missing assets.** Read the `Cannot load` lines in the output before you judge the picture.
- **Review by the user.** Show the shots themselves, not only their paths.

## Judging looks

- Judge colour and tone on real terrain at a normal time of day (for example `--world Altis`, `setDate [2035, 6, 24, 11, 0]`). The VR world is lit so brightly that mid greys render close to white.
- Procedural textures (`#(argb,8,8,3)color(...)`) render much brighter than a PAA with the same values. Use them only to compare parts of one model against each other, never as a brightness reference.
- To find out whether a dark area comes from the texture or the model, set every hidden selection to one flat procedural colour. If the area is still darker, the cause is the model (normals, shadow LOD), not the paint.
- P3D model space is left-handed. When you compute a decal's right-hand direction from its normal and up vector, use `cross(normal, up)`; `cross(up, normal)` mirrors text. Check text in a close-up shot.

## Rules

- The runner starts `arma3_x64.exe` directly (no BattlEye) with `-window -noPause -noPauseAudio -name=uksfdevclient`. It kills only the PID it started. Other sessions and the user run their own clients at the same time. Never kill `arma3_x64` by name. If a run reports "vanished without a shutdown line", another script killed it. Find that script and fix it so it kills only its own PID.
- `playMission` takes a path inside a loaded PBO, such as `\uksf_vclient\vclient.VR`. An absolute folder path makes Arma quit silently with "Shutdown normally". The runner handles this; keep it in mind if you change the mission.
- The local `@uksf_dependencies` and `.hemttout/dev` builds are what the client loads. Put the build under test there, or point a preset at it. Do not create extra mod folders in the Arma directory.
- Screenshots go through the shared profile `uksfdevclient`, named with a per-run id, and each run moves only its own files to `--out`. Parallel runs from several sessions are safe. Delete `--out` folders when the check is done (scratch rule).
- The client cannot press keys or fly yet. To test that, add an input hook to the uksf extension or a debug component, and record it here.
