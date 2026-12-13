---
title: "Arma config patching and runtime validation"
summary: "Config patches that hemtt check passes but the engine breaks: bare re-open wipes inheritance, mis-scoped forward declarations, partial nested overrides, wrong read level, wrong parent; Eden module chain, compileString, CBA XEH patches, faction VR-spawn check, skeleton name collision."
---
# Arma config patching and runtime validation

`hemtt check` validates an addon alone: syntax and the presence of parents. It cannot see how the engine merges a patch into the loaded config, how Eden resolves attributes, or how loadouts resolve at spawn. Every failure on this page passes `hemtt check` and shows only in game or in the RPT. The `arma-config-syntax` skill has the editing patterns. This page explains the engine behaviour behind them.

## How to validate a config change

1. Build and load the change in game (see the `arma-dev-test-server` skill).
2. Force-load each touched class: spawn vehicles, put weapons and ammo on a unit. A `scope` 0 or 1 base cannot be created, so read its resolved config instead.
3. Read back the values you changed, and also their sibling classes and identity properties.
4. Scan the RPT. `No entry ...`, `'/' is not a value`, and `Size: '/' not an array` are real defects. They usually come in cascades.
5. Check every `Updating base class 'P1'->'P2', by '<addon>'` line that names a UKSF addon against the original parent in the config export. The line is normal when another mod emits it. Fix the parent. Never delete the patch to silence it.

## Five silent merge failures

When an addon later in load order re-opens an existing class, the engine merges its properties onto that class. These five mistakes break the merge silently. Five of them were found in the UKSF air-defence overhaul (June 2026), and a 2026-10-04 audit found 15 more of the fifth kind.

1. **A bare re-open wipes inheritance.** `class X { onlyMyProp = 1; };`, where `X` gets its content from a parent (a fire mode off `Mode_*`, a sensor off a `SensorTemplate*`), drops everything `X` inherited. Tell: a burst of `No entry '....X.<inheritedProp>'`. Fix: always write `class X : RealParent { ... };`.
2. **A mis-scoped forward declaration makes an empty shadow class.** A forward declaration creates or refers to a class at the scope where you write it. In the wrong scope it creates a new empty class. Inheriting it wipes the real base's properties, and an empty `class Foo;` at a config root becomes a real queried class with `No entry` cascades. Declare engine and global base classes at file root, outside the `Cfg*` container. Declare a container subclass that a child needs for `: Name` inside its owning parent class.
3. **Overriding one nested subclass of a third-party class keeps only what you redeclare.** Re-opening one sensor, fire mode, or turret optic drops the sibling subclasses and identity properties (such as `componentType` or `simulation`) that you did not redeclare, even though your one value reads back correctly. Copy the complete member and change only your target.
4. **A property set at the wrong level does nothing.** The engine reads many properties from a nested context: weapon AI and ballistic properties from the active fire mode (for example `aiDispersionCoefX/Y` on a multi-mode weapon), sensor ranges from the sensor component. Set them in the base subclass that the others inherit.
5. **A patch with the wrong parent re-parents the class.** `class X : P2 {...}`, where the real parent is `P1`, moves `X` and its children under `P2`. The same happens to a nested class: `class Turrets : Turrets` on a class whose original `Turrets` had no parent pulls in the parent class's turrets. Tell: `Updating base class 'P1'->'P2', by '<your addon>'`. Examples from the audit: a boat inheriting the vanilla speedboat turrets, S-5 rockets under `BulletBase`, civilians under `SoldierWB`, rifle variants losing their textures. Copy the parent from the config export, or declare the nested class without a parent when the original has none.

## Eden modules need the full inheritance chain

A custom Eden module needs the chain from `Logic` through `Module_F`, `AttributesBase` re-inherited in the base module, and `ModuleDescription` declared both inside `AttributesBase` and at vehicle level. A shorter form compiles but Eden shows missing attribute fields with no error.

```cpp
class Logic;
class Module_F : Logic {
    class AttributesBase;
};
class MyModule : Module_F {
    class AttributesBase : AttributesBase {
        class ModuleDescription;
    };
    class ModuleDescription;
};
class MyChildModule : MyModule {
    class Attributes : AttributesBase {
        class ModuleDescription : ModuleDescription {};
    };
    class ModuleDescription : ModuleDescription {
        description = "...";
    };
};
```

`ModuleDescription` inside `Attributes` drives the ModuleInfo control. At vehicle level it drives the description text. Reference: `ModuleCombatPatrol_Init_F` in the config export.

## Eden `compileString = 1` changes the stored type

With `compileString = 1` on an Eden attribute, `_value` in `expression` is the result of `call compile <input>`, not the typed string. UKSF module list attributes store the string and parse it later with `parseSimpleArray` through `uksf_common_fnc_convertToArray`, which accepts only ARRAY or STRING and otherwise returns `[]`. The UKSF `autoplace` module shipped with `compileString = 1` on its unit list (April 2026). It worked only for bracket-array input. The comma form that its tooltip suggested gave an empty list and a silent module exit with at most an RPT warning.

For list attributes parsed by `parseSimpleArray`: use a plain `Edit` with no `compileString`, give the default as a quoted array literal (`defaultValue = "['unit_a','unit_b']"`), and describe the bracket-and-quote form in the tooltip. Keep `compileString = 1` for attributes that need a full SQF expression. Source: BI wiki *Eden Editor: Configuring Attribute*.

## Patching CBA XEH onto classes that drop it

`CBA_fnc_supportMonitor` lists CfgVehicles classes that declare `EventHandlers` locally without `CBA_Extended_EventHandlers`. `[true] call CBA_fnc_supportMonitor` returns `[class, mod]` pairs. Children that inherit `EventHandlers : EventHandlers` are fixed with their ancestor, so patch only classes whose local `EventHandlers` has no parent:

```cpp
class CBA_Extended_EventHandlers_base;
class CfgVehicles {
    class Parent;
    class X : Parent {          // must match the real parent
        class EventHandlers {   // parentless, like the original
            class CBA_Extended_EventHandlers : CBA_Extended_EventHandlers_base {};
        };
    };
};
```

- `requiredAddons` must list the owning CfgPatches of every patched class (first entry of `configSourceAddonList`). One wrong name and the engine skips the whole addon.
- A man class in the list also gives `One or more children of class CAManBase do not support Extended Event Handlers. Fall back to loop.`
- `Static` classes (houses, `Bomb`) have XEH off on purpose (`SLX_XEH_DISABLED = 1`). Turn it on per class with the CBA `XEH_ENABLED` shape only when something needs it, such as ACE refuel on fuel props. For a prop that should not be a fuel source, `ace_refuel_fuelCargo = -1` removes the warning instead.

UKSF patches 211 classes this way in modpack `addons/common/common_compat`. After the patch the support monitor returns no classes and spawned objects report `cba_xeh_isInitialized`.

## Faction addons: spawn every class

A clean `hemtt check` proves a faction addon rapifies, not that its units work. Found only in the RPT:

- An invalid magazine or weapon class in a loadout: `Error: creating magazine <class> with scope=private`. The item never loads.
- Too many magazines for uniform and vest: `Some of magazines weren't stored in soldier Vest or Uniform?`. The extra magazines are lost. Trim spares or move launcher rounds to a backpack.
- An invalid `identityTypes` language token: `LanguagePOL` does not exist, `LanguagePOL_F` does. A wrong token falls back to default voices.
- A missing `requiredAddons` entry when a class inherits another UKSF faction's class. The engine still merges it, so this is a load-order convention gap, not a hard failure.

Method: build the class list from `CfgPatches >> units[]`, keep `scope` 1 or more, create men (`isKindOf "CAManBase"`) with `createUnit` and other classes with `createVehicle` on a 50 m grid in VR, then grep the server RPT case-insensitively for `not found`, `not fitting`, `error: creating`, `weren't stored`, and `cannot load`. Before you flag a property as missing because a sibling faction sets it, check the base class. For example, CUP static bases already set `scopeCurator = 2`, but base cargo is not cleared by inheritance, so `INVENTORY_EMPTY` is still needed. Evidence: the SAF faction review (PR #1198, July 2026) found a wrong magazine class and four capacity overflows in 53 classes that `hemtt check` passed.

## Embedded skeleton name collisions break reloads

When two weapon models embed a skeleton with the same name but different bones, Arma registers the first one it loads. Models loaded later with that name use the wrong skeleton, and their reload never completes: ammo stays at 0. The RPT shows `Embedded skeleton <name> in '<first.p3d>' has different [ bones count ] in different p3d files.` Which family breaks depends on load order, so the bug looks intermittent. Test both orders.

Known case (2026-10-11): CUP M249 models and the 3CB L110 models both embed `M249skel`. Renaming the 3CB skeleton to `L110skel` fixed reloads for nine variants in both orders. Fix it by renaming the skeleton in one family's ODOL. The name is the first zero-terminated string of the ODOL skeleton block, so a same-length rename changes only those bytes. For a Workshop PBO, ship the rename as a patcher manifest with the `set-skeleton-name` op (see [arma-pbo-models-and-dependency-patching](arma-pbo-models-and-dependency-patching.md)).

## Superseded pages

This page replaces: arma-config-patch-merge-semantics, eden-module-inheritance-chain, eden-attribute-compilestring-stores-evaluated-result, cba-xeh-support-monitor-patch, faction-addon-runtime-validation, arma3-embedded-skeleton-name-collision.
