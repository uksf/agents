---
title: "ACE3 frag CfgAmmo configuration requirements"
summary: "ACE frag spawn requires gurney_k/c + charge + metal on ammo class; force=1 bypasses the iHR>=4.5 gate; missing any field triggers \"lacks proper explosive properties\" warning."
---

# ACE3 frag CfgAmmo configuration requirements

## Required fields per ammo class

For ACE frag system to spawn fragmentation on detonation:

```cpp
class my_ammo : SomeBase {
    ace_frag_skip = 0;          // 1 = explicitly skip frag
    ace_frag_charge = 4500;     // grams of HE
    ace_frag_metal = 9500;      // grams of fragmenting metal
    ace_frag_gurney_c = 2700;   // m/s, Gurney constant of explosive (PBX/RDX ~2700, tritonal 2320)
    ace_frag_gurney_k = 0.5;    // geometry coefficient (1/2 cylindrical, 3/5 spherical)
    ace_frag_classes[] = { "ace_frag_medium" };  // array of fragment ammo classnames
};
```

Missing any of `charge`, `metal`, `gurney_c`, `gurney_k`, or `classes` → ACE prints `INFO: Ammo class %1 lacks proper explosive properties definitions for frag!` to RPT and falls back to defaults (charge=1, metal=2, gurney_c=2440, gurney_k=0.5).

## The shouldFrag gate

`ace_frag_fnc_shouldFrag` (`addons/frag/functions/fnc_shouldFrag.sqf`) decides whether an ammo class is allowed to spawn fragments:

```
if ace_frag_skip == 1                                    → no frag
if ace_frag_force == 0:
    if explosive < 0.5                                   → no frag
    if indirectHitRange < 4.5                            → no frag
    if indirectHit * sqrt(indirectHitRange) < 35         → no frag
```

**The `indirectHitRange < 4.5` gate is the common surprise.** Setting `iHR` to 3-4m for a tight overpressure plateau (frag-dominant kill profile) trips this check and ACE silently skips frag entirely.

**Fix**: set `ace_frag_force = 1` to bypass the gate. The intent flag is "yes, this is a frag warhead, regardless of vanilla `explosive`/`iHR` numbers".

## Reference values for AAM-class warheads

Real-world public estimates (BVR / MR / SR class):

| Missile | Warhead | charge (g) | metal (g) | gurney_c | gurney_k |
|---|---|---|---|---|---|
| Meteor (BVR) | 25kg HE-frag | 4500 | 9500 | 2700 | 0.5 |
| AMRAAM (MR) | 22kg WDU-33 | 3800 | 8000 | 2700 | 0.5 |
| ASRAAM (SR) | 10kg HE-frag | 1800 | 3800 | 2700 | 0.5 |
| AIM-9X Sidewinder (SR) | 9.4kg WDU-17 | 1700 | 3600 | 2700 | 0.5 |
| Titan AA (vanilla MANPAD) | small | 1020 | 1980 | 2501 | 0.5 |
| Hydra-70 rocket | small | 387 | 5800 | 2700 | 0.5 |
| GBU-12 LGB | 227kg | 87000 | 140000 | 2320 | 0.5 |

ACE's vanilla `CfgAmmoFragParameters.hpp` covers most BIS ammo classes; mod-added missiles need explicit entries.

## See also

- Frag spawn dispatch path: `ace-frag-spawn-requires-fired-eh-path.md`
- Frag projectile per-target routing: `ace-frag-projectile-routes-to-structural-on-armoured-targets.md`
