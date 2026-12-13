## Resolve inherited values (Node)

For any question that reads property values across classes, run the resolver. Do not write your own parser or a regex indexer. A hand-written resolver tends to recurse forever on `class Turrets: Turrets`.

```bash
node <skill-directory>/scripts/config-resolve.mjs "$f" '<Class/Path>' [property ...]
```

- The path uses `/` between classes and ignores case. A `*` segment matches every child class, own and inherited.
- It prints one JSON line per matched class: `path`, `inherits` (the resolved parent chain), and `props`. With no property names, `props` holds every resolved property and `classes` lists the child classes.
- It resolves inherited properties, nested-class bases (`class Turrets: Turrets` takes the parent class's `Turrets`), `delete`, and `a[] += {...}`. Missing properties print `null`.
- It writes `warning:` lines to stderr for a missing base class or an inheritance cycle, and exits 1 with `no class <path>` when nothing matches.
- Each call parses the whole dump, which takes tens of seconds for 145 MB. Put every class of a survey in one call with `*`.

Examples:

```bash
node <skill-directory>/scripts/config-resolve.mjs "$f" 'CfgVehicles/*/Turrets/*' gunnerType weapons minElev
node <skill-directory>/scripts/config-resolve.mjs "$f" 'CfgPatches/*' units
```

To call it from your own Node script, import `parseConfig` and `createResolver` from `scripts/config-resolve.mjs`.

## Common query recipes (config_<v>.cpp)

**Enumerate all classes inheriting a base:**
```
Grep pattern: ^\s*class \w+\s*:\s*<BaseName>\b
```

**Find the addon that owns a given leaf class:**
1. Grep for `"<ClassName>"` in `units[]`/`weapons[]`/`vehicles[]` arrays.
2. Walk back to enclosing `class <Addon>{...}` inside `class CfgPatches{...}`.

**Filter inheritance chain:**
```
# All ammo classes inheriting from MissileBase or its descendants
Grep pattern: ^\s*class \w+\s*:\s*(MissileBase|ammo_Missile_\w+Base|<other-known-bases>)\b
```
