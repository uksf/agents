---
name: uksf-knowledge
description: "Use before research, debugging, design, or code review on UKSF code: Arma 3 SQF, locality and headless clients, CBA settings, ACE, ACRE, config patching, HEMTT, missiles, sensors, damage, sound, test launches, PBO and model patching, signing, and the review criteria for SQF, the .NET API, and the Angular web app. Indexes topic pages of verified facts under references/. Read the index, then the matching pages, before you guess or search the web."
---

# UKSF knowledge

Each page covers one topic and states its evidence. For Arma work, start at the modpack stack page: it maps each kind of question to its page. Read the summary here, then open the page before you rely on it. The pages are an export: change them only through the maintainer's export, never by hand in this repo.

## Concepts

- [Fired event routing in CBA XEH and ACE](references/concepts/ace-fired-event-routing.md): Which handlers see a shot and with which shooter: CBA XEH shares one fired _this array, ACE firedEH picks firedPlayer, firedPlayerVehicle, or firedNonPlayerVehicle from the gunner seat; upstream skips driver turret [-1], the UKSF fork checks it; history of the Immersion rewrite removed in 5.23.19.
- [ACE missile guidance, fuzes, and sensors](references/concepts/ace-missile-guidance-and-sensors.md): Guided-missile facts for config and SQF work: seeker keys live under CfgAmmo >> ammo >> ace_missileguidance, Dagr LIN pitches up air launches (use DIR), proximityExplosionDistance does nothing so script triggerAmmo, APN beats ZEM, tuning rig and [uksf_aam] telemetry, sensor red needs confirmSensorTarget.
- [Arma 3 callExtension size + timing limits](references/concepts/arma-callextension-size-limits.md): Output buffer 10240 B, arg-array length 2048, no per-arg-string cap, 1s execution timeout per call.
- [Arma config patching and runtime validation](references/concepts/arma-config-patching.md): Config patches that hemtt check passes but the engine breaks: bare re-open wipes inheritance, mis-scoped forward declarations, partial nested overrides, wrong read level, wrong parent; Eden module chain, compileString, CBA XEH patches, faction VR-spawn check, skeleton name collision.
- [Arma damage, explosives, and ACE fragmentation](references/concepts/arma-damage-and-fragmentation.md): How Arma and ACE apply damage: HandleDamage parameters and event pairs, indirectHit plateau and quartic falloff to 4x indirectHitRange, fast-jet hitpoints filter small non-explosive fragments, ACE frag config keys and the indirectHitRange 4.5 gate, frag needs the Fired path, overpressure and backblast cones.
- [Arma locality, groups, and headless clients](references/concepts/arma-locality-and-headless-clients.md): Where SQF must run when ACE moves AI to a headless client: spawn on the HC via headlessEvent, gate group code on local _group not isServer, createGroup [side, true] instead of deleteGroup, gate waypoint OnActivation, keep transport groups on the server.
- [PBOs, binarised models, signing, and dependency patching](references/concepts/arma-pbo-models-and-dependency-patching.md): How UKSF changes third-party PBOs: uksf-patcher manifests in uksf/modpack patches/<mod>/ pinned by pristineSha256, Latin-1 asset names for Cyrillic-mangled PBOs, ODOL editing rules (proxies, pylons, shadow volume, axes), uksf-sign hashing rules that match DSSignFile, HEMTT verify trusts the embedded key.
- [Arma sound config and runtime audio](references/concepts/arma-sound-and-runtime-audio.md): Engine sound plays only files packed and shipped in advance (say3D needs CfgSounds, playSound3D needs an existing file); .ogg paths need the extension or the engine looks for .wss; runtime audio goes through ACRE2 base64 injection or a client OpenAL extension; setRandomLip animates speech.
- [Launching Arma test clients and test missions](references/concepts/arma-test-launch-and-missions.md): Rules for scripted Arma test runs: -init=playMission needs the exact folder with world suffix and fails silently otherwise, test clients need a non-elevated Steam and no -filePatching, dismiss the ACRE2 install dialog, API-launched test missions need ItemIDProvider nextID and a kept player group.
- [CBA settings: sources, priority, and test runs](references/concepts/cba-settings.md): How CBA picks a setting value: client, mission, and server sources, force and force force priority, server force force beats mission force; mission cba_settings.sqf needs cba_settings_hasSettingsFile; registry accessors; DevRun copies the modpack cba_settings.sqf only when MODPACK_REPO_PATH holds it.
- [SQF code review criteria](references/concepts/sqf-code-review-criteria.md): Eleven review categories for UKSF SQF changes: correctness, syntax, command usage, CBA/XEH handlers, ACE preference, locality and JIP behaviour, edge cases, optimisation, style, Eden modules, CBA HashMaps. Applied on top of universal review dimensions.
- [SQF command behaviour and style rules](references/concepts/sqf-command-behaviour.md): SQF traps an agent hits when writing or reviewing code: no closures, apply+continue inserts nil, deleteAt -1 no-op, _arr#N style, parseJSON mode 2 HashMap, unordered HashMap keys, surfaceIsWater wave flicker, HandleChatMessage typed-chat filter.
- [UKSF API code review criteria](references/concepts/uksf-api-code-review-criteria.md): Review criteria for UKSF .NET API changes: async/LINQ/dispose correctness, modern C#, module DI and CQRS, MongoContext data access, typed SignalR hubs, endpoint auth, fully mocked tests, and field-by-field API/web contract checks.
- [SignalR JSON casing silent mismatch](references/concepts/signalr-json-casing-mismatch.md): ASP.NET controllers default to camelCase (Web defaults). SignalR `AddJsonProtocol` defaults to null = PascalCase. Mismatch produces silent push failures — frontend sees `undefined`, no error.
- [UKSF web code review criteria](references/concepts/uksf-web-code-review-criteria.md): Review criteria for UKSF Angular changes: subscription leaks, modern standalone Angular, DestroyableComponent and first() patterns, HTTP in services only, permission guards, SCSS variables, Vitest mocking, and ng build as the template gate.
- [UKSF web layout system — shell-owned padding, gap-based spacing](references/concepts/uksf-web-layout-system.md): Every routed page wraps in <app-default-content-areas> + a content-area shell (main/full/side). Shells own 16px padding. Spacing between elements uses gap, not margin.

## Decisions

- [ACE missile guidance: patch in-place on vanilla/3rd-party ammo bases (Route 2) rather than creating duplicate UKSF ammo classes](references/decisions/ace-missileguidance-route2-in-place-patch.md): Add ace_missileguidance subclass directly onto vanilla/CUP/3CB ammo classes in place; never create uksf_* duplicate ammo classes that would require rewiring every consumer aircraft pylon.

## Entities

- [UKSF Arma 3 modpack stack and knowledge map](references/entities/arma3-modpack-stack.md): Start page for UKSF Arma work: repos (uksf/modpack, uksf/air, UKSF ACE fork, uksf/tooling), HEMTT build, CBA, ACE3, ACRE2, the arma-rs uksf_x64 extension, source conventions and macros, and which topic page answers which question.
- [ArmaRadio](references/entities/armaradio.md): BrettMayson/ArmaRadio injects positional audio into Arma 3 via its own OpenAL device (not TeamSpeak, not the engine) — a reference for streaming arbitrary audio in-game.
- [SteamCMD workshop download failure mode](references/entities/steamcmd-workshop-download-failure-mode.md): SteamCMD has no reliable exit code and can leave a stale/empty content folder after a failed update, so a retry that doesn't delete that folder never refetches and masks the real error.
- [UKSF API and web stack (.NET 11, Angular 22)](references/entities/uksf-api-stack.md): uksf/api is a modular monolith on .NET 11 with MongoDB, SignalR hubs, MassTransit sagas, and EphemeralMongo tests that must mock every external service; uksf/web is Angular 22 standalone components, Bun, Vitest, Playwright.

## Sources

- [arma-rs — Rust framework for Arma 3 extensions](references/sources/arma-rs.md): Rust crate abstracting Arma 3's C FFI extension protocol.
- [BI Wiki — drawIcon3D](references/sources/bi-wiki-drawicon3d.md): Arma `drawIcon3D` renders world-space text or icons each frame, normally from a `Draw3D` mission event handler using visual object position.
- [BI Wiki — sensor target classification](references/sources/bi-wiki-sensor-target-classification.md): Active radar can detect a target while its relationship stays unknown. confirmSensorTarget marks an entity hostile for one side and makes it red on the sensor display.
- [CBA_A3 — Community Base Addons for Arma 3](references/sources/cba-a3.md): Foundation framework for Arma 3 mods. XEH, event handlers, settings, keybinds, hashmaps, function caching. ACE3/ACRE2/UKSF all depend on it. GPLv2 with non-GPL-call exception.
