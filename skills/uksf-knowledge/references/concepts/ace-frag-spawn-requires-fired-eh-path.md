---
title: "ACE3 frag spawn requires Fired EH path"
summary: "ACE frag wires its Exploded EH inside the Fired EH; createVehicle + setDamage 1 detonates but bypasses Fired EH so ACE frag never spawns. Use ace_frag_fnc_frago manually for synthetic tests."
---

# ACE3 frag spawn requires Fired EH path

## Why createVehicle'd ammo doesn't spawn frag

ACE frag's setup function `ace_frag_fnc_fired` (`addons/frag/functions/fnc_fired.sqf`) runs only on **Fired EH dispatch**. It attaches the `Exploded` event handler to a projectile that goes on to detonate.

If you spawn a projectile with `'Sh_120mm_HE' createVehicle [...]` and detonate it via `setDamage 1` or `triggerAmmo`, **the Fired EH never fires**, so the Exploded EH is never attached. The shell explodes natively but ACE frag stays silent — zero frag spawn, despite shellType being a known frag-eligible ammo class.

Symptom: RPT shows zero `frago: _fragPosASL` lines for the synthetic detonation, no `total created: _fragCount` traces.

## Workaround for synthetic tests

Call `ace_frag_fnc_frago` directly with a position and ammo classname:

```sqf
private _fragCount = [_fragPosASL, 'rksla3_ammo_meteor'] call ace_frag_fnc_frago;
```

Returns the number of fragments spawned. Bypasses the Fired EH gating entirely.

## Implication for in-mission detonations

For **player-fired weapons** (rifle, vehicle weapon, missile via guided launcher) the Fired EH fires normally and frag works as designed. The synthetic-spawn path is only relevant for test harnesses or scripted ambient effects.

For **scripted projectiles** that need ACE frag, either:
1. Use a unit + weapon + `unit fire`/`unit forceWeaponFire` (real Fired EH path)
2. Or call `ace_frag_fnc_frago` manually after detonation
