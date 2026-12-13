## File-level conventions

- **No tabs** — spaces only. HEMTT errors on tabs.
- **No BOM** — files must be plain UTF-8 (or ASCII).
- **`};` not `}`** when closing a class body.
- **UK English** spelling in identifiers, comments, and user-facing strings (`colour`, `behaviour`, `centre`).
- **No abbreviated identifiers** (`_position` not `_pos`).
- **Sparse comments** — explain non-obvious *why*, never restate the code.

## Eden module inheritance (special case)

Eden modules need the full chain:

```cpp
class Logic;
class Module_F : Logic { class AttributesBase; class ModuleDescription; };
class MyModule : Module_F {
    class AttributesBase : AttributesBase {
        class ModuleDescription : ModuleDescription {};
    };
    class ModuleDescription : ModuleDescription {};
};
```

Both nested AND top-level `ModuleDescription` are required. Reference `ModuleCombatPatrol_Init_F` in the cache for a working template.

Eden attribute footguns:

- `validate = "NUMBER"` stores the value as a **number**, not a string. `parseNumber` on it errors. Use directly or guard with `isEqualType`.
- `compileString = 1` passes `call compile <input>` instead of the raw string — breaks `parseSimpleArray` / `convertToArray` downstream. Don't use on class-name list attributes; default to a quoted SQF array literal: `defaultValue = "['unit_a','unit_b']"`.

## Quick workflow when patching a vanilla / third-party class

1. Look up the existing class in `arma-config-cache` (`config_<v>.cpp`) — find its full parent chain.
2. Identify the deepest subclass you need to touch.
3. Walk the chain lazily: bare forward decl for classes whose subclasses you don't touch; `class X : Parent { class Sub; };` for the ones in your path.
4. Write your overrides using `: Parent` at every level — never bare bodies on inherited classes.
5. `hemtt check` — must be clean.
6. Build + load in-engine and **verify against the RPT + resolved values** (HEMTT won't catch the merge-time failures above).

## Verifying config patches (beyond HEMTT)

`hemtt check` validates the addon in isolation: syntax, parent presence. It cannot see what happens when the engine **merges** your patch with the base game + other mods at load. The merge-time failure modes above (empty-shadow inheritance, wiped members, lost siblings, no-op overrides) surface **only at runtime, in the RPT**. So after any patch that touches existing/third-party classes:

1. **Force the classes to load.** Config defects for a class often only fire when it's instantiated — spawn every vehicle and (via a unit / vehicle) every weapon/magazine/ammo you touched. Scope-0/1 abstract base classes can't be created directly (`Cannot create entity with abstract type … (scope = private)`) — verify those by reading their resolved config instead.
2. **Read back resolved values.** Confirm each property you set resolved to the expected value at the level the engine reads it (e.g. `getNumber (configFile >> "CfgWeapons" >> cls >> mode >> "maxRange")`). For nested subtrees, also read the **siblings and identity props** you meant to preserve, and count subclasses — a partial override can read correct for your one value while having wiped everything around it.
3. **Scan the RPT for defect signatures:**
   - `Warning Message: No entry '…/Class.prop'` — a property/subclass the engine expected is missing → wiped member or empty-shadow inheritance.
   - `'/' is not a value`, `Size: '/' not an array` — usually an empty/shadowed class being read as a value/array.
   - These often arrive in **cascades** (one broken class → dozens of lines). Collapse with `sed -E 's/[0-9]+/N/g' | sort | uniq -c` to see distinct signatures and attribute them to your classes.
4. **Distinguish noise from defects.** `Updating base class X->…` is **normal** config-merge info (vanilla + every mod emit hundreds — it just means a class is being extended/re-based); it is *not* an error. Baseline mod warnings exist independent of your patch — when in doubt, compare counts/signatures against your patched class names. **Treat nothing as benign by assumption — confirm each line is either baseline or harmless, don't presume it.**

## References

- BI wiki: [Arma 3: Characters And Gear Encoding Guide](https://community.bistudio.com/wiki/Arma_3:_Characters_And_Gear_Encoding_Guide) — canonical inheritance section, properties, macros
- BI wiki: [Class Inheritance](https://community.bistudio.com/wiki/Class_Inheritance)
- UKSF modpack `CLAUDE.md` — CBA macro table, naming conventions, lint rules
- `arma-config-cache` skill — querying released configs to walk chains
