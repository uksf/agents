## Properties

Properties are bare `key = value;` pairs inside a class body. No declaration, no type — type is inferred from value form.

```cpp
class MyClass {
    scope = 2;                              // number
    displayName = "My Display Name";        // string
    side = 1;                               // number (enum-ish)
    hiddenSelections[] = { "camo1", "camo2" };  // array (note the [])
    icon = "\path\to\icon.paa";             // path string
};
```

Rules:

- Array properties have `[]` after the name. Values in `{ ... }`.
- No trailing comma after last element in arrays. (HEMTT tolerates but it's non-idiomatic.)
- Strings use double quotes. Backslashes are literal (paths don't need escaping).
- Re-declaring a property in a child overrides. Arrays are **fully replaced**, not merged.
- `+=` / `-=` exist for some array properties (`weapons[]`, `magazines[]`) but are inconsistent across engines — avoid in patches unless certain.

## CfgPatches

Every addon must have a `CfgPatches` block:

```cpp
class CfgPatches {
    class ADDON {                           // ADDON macro = uksf_<component>
        name = COMPONENT_NAME;
        units[] = { "uksf_mycomp_unit1" };  // classes registered to this addon
        weapons[] = {};
        requiredVersion = REQUIRED_VERSION;
        requiredAddons[] = { "uksf_common" };
        author = QUOTE(UKSF);
        VERSION_CONFIG;
    };
};
```

`units[]` / `weapons[]` registration is what makes classes appear in Zeus and load with the addon. Forgetting to register breaks editor visibility silently.

## Includes

```cpp
class CfgVehicles {
    #include "CfgVehicles_units.hpp"
    #include "CfgVehicles_vehicles.hpp"
};
```

`#include` is literal substitution — no semicolon, no namespacing. The included file's content lands exactly where the line is. Design so include order doesn't matter (forward-declare cross-file refs at the top of `config.cpp`).

## Macros

`#define NAME(P1,P2) ...` — text substitution. Multi-line macros need `\` at end of every line except last. Capital names by convention.

```cpp
#define UNIFORM(NAME,DN,TEX) \
    class NAME : Uniform_Base { \
        displayName = DN; \
        hiddenSelectionsTextures[] = { TEX }; \
    };

UNIFORM(uksf_uniform_a, "Uniform A", "\path\a.paa");
```

CBA + UKSF provide a standard macro set (`GVAR`, `QGVAR`, `EGVAR`, `FUNC`, `EFUNC`, `PREP`, `QPATHTOF`, `QUOTE`, `ARR_N`, `VERSION_CONFIG`, etc.). When passing arrays inside macros use `ARR_N(...)` — bare commas break macro parsing.

```cpp
PREVIEW(QPATHTOF(data\preview.paa));        // single arg — fine
SOME_MACRO(ARR_3("a","b","c"));             // array arg — needs ARR_3
```

## HEMTT lint hot spots

`hemtt check` enforces these. Fix before commit.

| Code | Issue | Fix |
|------|-------|-----|
| L-C04 | Class's parent is not present | Forward-decl the parent (with its own parent if needed — walk the chain) |
| L-S18 | `vehicle _x == _x` | `isNull objectParent _x` |
| L-S19 | `!(... isEqualTo ...)` | `... isNotEqualTo ...` |
| L-S25 | `count waypoints _grp > 0` | `waypoints _grp isNotEqualTo []` |

HEMTT-specific behaviour quirks (UKSF):

- `sqf.event_unknown` lint `enabled = false` ignored — workaround via `options.ignore` listing command names.
- `sqf.function_undefined` prefix collision between `uksf_air_*` and `uksf` prefix — use `options.ignore`.
- `VERSION_CONFIG` macro needs `VERSION = MAJOR.MINOR` (2 parts, not 3).
