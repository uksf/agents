### Pattern: override a nested subclass

To touch `Sounds` inside an existing `MyVehicle`:

```cpp
class CfgVehicles {
    class BaseVehicle;                          // bare — we don't touch its members
    class MyVehicle : BaseVehicle {             // existing class declared WITH its real parent
        class Sounds;                           // forward decl: subclass we'll override
    };
    class MyMod_Vehicle : MyVehicle {           // our new class
        class Sounds : Sounds {                 // inherit existing Sounds (don't wipe)
            engineVolume = 0.5;
        };
    };
};
```

Why each line matters:

- `class BaseVehicle;` — bare forward decl. We never reference its subclasses, so no body needed.
- `class MyVehicle : BaseVehicle { ... };` — existing class declared **with its real parent**. Required for the engine to treat this as a reference to the existing class, not a new empty redefinition. **Forgetting `: BaseVehicle` here silently breaks the chain — HEMTT won't catch it.**
- `class Sounds;` inside `MyVehicle` — forward decl so `MyMod_Vehicle` can write `: Sounds`.
- `class Sounds : Sounds { ... }` — inherits the existing Sounds. Without `: Sounds`, the body would **wipe** all inherited Sounds subclasses (engine treats it as a new empty Sounds).

### Pattern: deeper subclass override

To override `Turrets > MainTurret > Optics > Wide`:

```cpp
class CfgVehicles {
    class BaseVehicle;
    class MyVehicle : BaseVehicle {
        class Turrets {
            class MainTurret {
                class Optics {
                    class Wide;
                };
            };
        };
    };
    class MyMod_Vehicle : MyVehicle {
        class Turrets : Turrets {
            class MainTurret : MainTurret {
                class Optics : Optics {
                    class Wide : Wide {
                        initFov = 0.3;
                    };
                };
            };
        };
    };
};
```

Each layer in the forward-decl path is a **bare** subclass (no `: Parent`), because we're only declaring that the subclass exists at that depth. Each layer in the override path uses `: Parent` to inherit.

### Forward-declaration scope — the empty-shadow trap

A forward declaration creates (or references) a class **at the lexical scope where you write it**. Put it in the wrong scope and you don't reference the real class — you create a new **empty** one that shadows it. Two consequences, both silent in HEMTT:

- **Inheriting the shadow wipes the member.** If you forward-declare an external/engine base inside the wrong container and then write `class X : ThatBase`, `X` inherits the *empty* shadow — losing every property the real base provided. The RPT fills with `No entry '….X.<prop>'` for each lost property.
- **The shadow becomes a real, queried class.** An empty `class Foo;` written at a config-root scope is a genuine (empty) class the engine may read properties off → `No entry '…/Foo.<prop>'`, `'/' is not a value`, `Size: '/' not an array` cascades.

**Rule:** forward-declare a class at the **same scope where the real class lives**. Engine/global base classes (e.g. shared templates referenced by `: SomeEngineTemplate`) belong at **file root — outside the `Cfg*` container**. A generic subclass name you only need so a child can write `: Name` (e.g. a container subclass) belongs **inside its owning parent class**, not at the `Cfg*` root. When unsure where the real class lives, check `arma-config-cache`.

### Overriding a third-party nested subclass: replicate the complete block

When you re-open a nested subclass of a class you don't own (a sensor, a fire mode, a turret optic, an effects block), inheritance often gives you an **empty or parent-level shell — not the patched class's own members**. Anything you don't redeclare is silently dropped (sibling subclasses vanish; identity properties like a `componentType`/`simulation` discriminator go missing → the member stops working). Partial overrides that *read back correct for the one value you set* can still have wiped everything around it.

**Rule:** to change one property of a third-party nested member, **replicate the whole member** — all sibling subclasses you want to keep, plus the properties that give it its identity — and change only your target value. Don't trust a partial re-open to merge. Cross-check the *full* resolved subtree (sibling count, identity props), not just the single value you edited.

### Property read-level — top-level overrides can be no-ops

The engine reads many properties from a **specific nested context**, not the class top level: weapon AI/ballistic properties from the active **fire mode**, sensor ranges from the **sensor component**, turret behaviour from the **turret**. Setting such a property at the class top level when the engine reads it from a sub-context is a **silent no-op** (HEMTT is happy, in-game nothing changes). Identify where the property is actually consumed and set it there — often on the **base sub-class that the others inherit**, so one override propagates. When a parent already sets it on a base mode/component, sibling modes inherit it; replicate that placement.

### Silent-failure footguns HEMTT won't catch

- `class Existing { ... };` (no `: RealParent`) when `Existing` is defined elsewhere → engine may treat as a **new empty class**, overwriting the existing one. Always declare existing classes with their real parent.
- **Bare re-open wipes inheritance — for *any* class, not just `Sounds`.** `class X { onlyMyProp = 1; };` where `X` gets its content by inheritance (a fire mode off `CannonCore`/`Mode_*`, a sensor off a template, any subclass with a real parent) drops everything `X` inherited. The tell is a burst of `No entry '….X.<inheritedProp>'`. Always restate `class X : RealParent { ... };`.
- Inheriting a forward-declared shell instead of the real class → wiped members (see *empty-shadow trap*).
- Overriding one member of a third-party nested subtree → lost siblings (see *replicate the complete block*).
- Setting a property at the wrong level → no-op (see *property read-level*).
- Skipping a forward decl in a deep chain → engine may render some intermediate subclasses inaccessible. Walk the chain end-to-end.

HEMTT catches "parent is not present" (`L-C04`) and syntax. It does **not** catch missing inheritance on declarations, empty-shadow inheritance, silent overwrites, lost siblings, no-op overrides, or any merge-time semantic change. **These are runtime config-merge issues — only the engine (RPT) sees them. See *Verifying config patches* in `eden-and-verification.md`.**
