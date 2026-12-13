---
title: "Arma 3 HandleDamage event format and event sequencing"
summary: "HandleDamage params are [unit, selection, damage, source, projectile, hitIndex, instigator, hitPoint]; selection=\"\" hitPoint=\"\" routes to root structural; EMPTY_PROJ events are death-cascade explosions (FuelExplosion, HelicopterExploSmall) not original bullets."
---

# Arma 3 HandleDamage event format and event sequencing

## Event params

```sqf
_target addEventHandler ['HandleDamage', {
    params [
        '_unit',         // damaged object
        '_selection',    // selection name from fire-geometry mesh - "" = structural/root
        '_damage',       // proposed damage value (return overrides)
        '_source',       // attacking object
        '_projectile',   // ammo classname - "" = no projectile (death cascade)
        '_hitIndex',     // numeric index of hitpoint, or -1 for structural
        '_instigator',   // attacker (player attribution)
        '_hitPoint'      // named HitPoint class - "hithull", "hitengine", etc; "" = structural
    ];
    nil  // returning nil means "engine, do whatever you were going to"
}];
```

`nil` return = use the proposed `_damage`. Returning a number overrides; returning the same value passes through.

## Event sequencing per impact

A single bullet hitting a vehicle typically produces TWO events:
1. **Acknowledgement event**: `_selection=""`, `_damage=0`, `_hitPoint=""`, projectile name preserved. "I hit the structural surface, damage is 0 because armor blocked / I bounced."
2. **Per-section event** (if penetration succeeds): `_selection="hitengine"`, `_damage=0.39`, `_hitPoint="hitengine"`, projectile name preserved. "Penetrated to engine section, applying damage."

Bullets that **fail penetration** produce only event 1 — the structural ack with damage=0. This is what fast-jet hitpoints filter small-caliber non-explosive bullets to.

Bullets that succeed produce event 1 + event 2. Sometimes multiple event-2s if the bullet path intersects multiple hitpoint zones (e.g. through cockpit and fuel tank).

## EMPTY_PROJ events (death cascade)

When a target's structural damage crosses the kill threshold, the engine fires **secondary explosion ammo** at the target as part of its death cascade:

- `FuelExplosion` (vehicles with fuel tanks) — massive damage to all hitpoints
- `HelicopterExploSmall` (rotorcraft + planes) — secondary disintegration burst
- `EMPTY_PROJ` events with `_projectile=""` and large damage values (300-1200 per hitpoint) — these are the cascade applying without an attributable source projectile

**These are NOT the original bullets.** Mistaking EMPTY_PROJ death-cascade events for the original frag/bullet damage that caused the kill is a classic analysis error: the cascade values are 10-100x the per-bullet values and skew any "frag damage" measurement.

To analyse the actual contribution of each frag bullet, group events by `_projectile` and **discard EMPTY_PROJ entirely** — those are post-kill noise.

## Practical capture pattern

```sqf
uksf_dev_probe_dmgEvents = [];
_target addEventHandler ['HandleDamage', {
    params ['', '_selection', '_damage', '', '_projectile', '', '', '_hitPoint'];
    uksf_dev_probe_dmgEvents pushBack [_selection, _damage toFixed 3, _hitPoint, _projectile];
    nil
}];
```

Then group by `_projectile` and split each group into structural-only vs per-hitpoint counts. Sum damage per group for total contribution.

## See also

- `arma-fast-jet-bullet-penetration-gate.md` — why fast-jet hitpoints filter small bullets to structural
- `arma-indirecthit-quartic-falloff.md` — explosive radius damage path that bypasses fire-geometry
