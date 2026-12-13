---
title: "CBA_A3 — Community Base Addons for Arma 3"
summary: "Foundation framework for Arma 3 mods. XEH, event handlers, settings, keybinds, hashmaps, function caching. ACE3/ACRE2/UKSF all depend on it. GPLv2 with non-GPL-call exception."
---

# CBA_A3 — Community Base Addons

**TL;DR**: Foundation mod that every serious Arma 3 modpack depends on. Provides the pre-Arma-native systems (event handlers, settings, keybinds, hashmaps) that community mods built on before BI shipped equivalents.

**Origin**: github.com/CBATeam/CBA_A3. GPLv2 with an explicit exception allowing non-GPL addons to CALL CBA functions without being themselves GPL-bound. Composition: ~56% SQF, ~33% C++, 5,432+ commits.

**Key subsystems**:

### Extended Event Handlers (XEH)
- Event hooks across vehicle config classes without conflicting with BI's native `EventHandlers`.
- `XEH_preStart`, `XEH_preInit`, `XEH_postInit` lifecycle used by every UKSF addon.

### Settings Framework
- `CBA_fnc_addSetting` — declared in `initSettings.sqf`.
- Client / server / mission scopes.
- Auto-generated in-game settings UI.

### Keybinds
- `CBA_fnc_addKeybind` — user-rebindable actions registered per-addon.

### Events
- `CBA_fnc_addEventHandler` / `CBA_fnc_localEvent` / `CBA_fnc_globalEvent` / `CBA_fnc_serverEvent`.
- Inter-component + networked event routing.

### Hashmaps
- Pre-date BI's native hashmaps; still widely used. Note: SQF hashmap iteration order is not guaranteed — see hashmap-iteration-nondeterminism.

### Function caching
- UI-namespace cached script compilation. ACE3 depends heavily on this for mission load times.

### Per-frame handlers
- `CBA_fnc_addPerFrameHandler` — receives `[_args, _idPFH]`; pattern documented in UKSF modpack CLAUDE.md.

**Relevance**:
- **Mandatory dependency** of UKSF modpack, ACE3, ACRE2, ZEN, every modern community mod.
- All of UKSF's `u\uksf\addons\*` rely on XEH + settings + events.
- GPLv2 with call-exception is why UKSF code can be non-GPL while linking CBA.

**Pitfalls / caveats**:
- **No lexical closures**: SQF code blocks stored for later execution (event handlers, PFH callbacks) do NOT capture their defining scope's `private` variables. Use GVARs for data that callbacks need. Documented trap in UKSF modpack CLAUDE.md.
- License field is GPLv2 — if you fork CBA, derivatives are GPL-bound. Calling CBA from non-GPL code is explicitly permitted.
