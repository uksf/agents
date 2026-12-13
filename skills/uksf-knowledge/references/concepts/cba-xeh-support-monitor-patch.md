---
title: "Patching CBA XEH onto classes that drop it"
summary: "CBA warns \"does not support Extended Event Handlers\" for classes that declare EventHandlers locally without a parent. Patch each such class, keep its EH parent, require its owner addon."
---
# Patching CBA XEH onto classes that drop it

`CBA_fnc_supportMonitor` (run at preStart, `[true] call CBA_fnc_supportMonitor` returns `[class, mod]`) lists every CfgVehicles class whose `EventHandlers >> CBA_Extended_EventHandlers >> init` is missing *and* which declares `EventHandlers` locally. Children that inherit `EventHandlers : EventHandlers` are fixed once their ancestor is fixed, so patch only the classes whose local `EventHandlers` has no parent:

```cpp
class CBA_Extended_EventHandlers_base;
class CfgVehicles {
    class Parent;
    class X : Parent {          // must match the real parent
        class EventHandlers {   // parentless, like the original; merges, keeps their init
            class CBA_Extended_EventHandlers : CBA_Extended_EventHandlers_base {};
        };
    };
};
```

`requiredAddons` must list the owning CfgPatches of every patched class (`configSourceAddonList` first entry). One wrong name and the engine skips the whole addon. A man class in the list also causes `One or more children of class CAManBase do not support Extended Event Handlers. Fall back to loop.`

`Static` classes (houses, `Bomb`) have XEH turned off on purpose (`SLX_XEH_DISABLED = 1`). Turn it back on per class with CBA's `XEH_ENABLED` shape (parentless EH with the XEH class plus `SLX_XEH_DISABLED = 0`) only when something needs it, e.g. ACE refuel's `needs XEH to init mission objects` on fuel props. For a class that should not be a fuel source, `ace_refuel_fuelCargo = -1` removes the warning instead.

UKSF applied this to 211 classes (Globe/expEden props, HAFM ships, PaddleMod, JBad powerlines) in modpack `addons/common/common_compat`, generated from a dev-run probe. Verified: support monitor returns 0 classes, spawned objects report `cba_xeh_isInitialized`.
