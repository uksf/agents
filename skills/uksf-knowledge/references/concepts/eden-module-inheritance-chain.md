---
title: "Eden module inheritance chain (Module_F)"
summary: "Eden 3DEN modules need the full Logic→Module_F inheritance chain + re-declared AttributesBase + ModuleDescription forward declarations. Short-cut declarations fail to resolve via HEMTT."
---

# Eden module inheritance chain

**Claim**: Creating a custom Eden 3DEN module via CfgVehicles requires the full inheritance chain from `Logic` through `Module_F`, with `AttributesBase` re-inherited at base-module level and `ModuleDescription` forward-declared both inside AttributesBase AND at vehicle level. Shortcut declarations compile but fail to resolve attributes correctly via HEMTT.

**Canonical template**:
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

**Key rules**:
1. Forward-declare `Logic`.
2. Declare `Module_F : Logic` with `class AttributesBase;` nested inside.
3. Base module re-inherits: `class AttributesBase : AttributesBase` with `class ModuleDescription;` nested.
4. Base module also forward-declares top-level `class ModuleDescription;`.
5. Child modules inherit `ModuleDescription : ModuleDescription` in **both places**:
   - Inside `Attributes` (drives the ModuleInfo control)
   - At vehicle level (drives the description text)

**Reference working example**: `ModuleCombatPatrol_Init_F` in the Arma 3 config cache (`@cache/AllInOneNNN.cpp`).

**Why**:
- The Arma config engine + HEMTT need the full parent chain to resolve attribute controls.
- Bare forward declarations compile but produce broken Eden UI (missing attribute fields, silent failures).
- Got stuck in circles before discovering this on UKSF modpack work — documented to prevent re-litigation.

**Pitfalls**:
- Attributes silently missing in the 3DEN UI if you skip the re-inheritance.
- `HEMTT check` does not flag this — failure surfaces only at runtime in the editor.
- Config-cache reference is the fastest way to verify pattern correctness.
