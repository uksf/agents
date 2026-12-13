---
title: "Arma damage, explosives, and ACE fragmentation"
summary: "How Arma and ACE apply damage: HandleDamage parameters and event pairs, indirectHit plateau and quartic falloff to 4x indirectHitRange, fast-jet hitpoints filter small non-explosive fragments, ACE frag config keys and the indirectHitRange 4.5 gate, frag needs the Fired path, overpressure and backblast cones."
---
# Arma damage, explosives, and ACE fragmentation

Use this page to design warheads and to measure damage in test runs. Missile guidance and fuzes are on [ace-missile-guidance-and-sensors](ace-missile-guidance-and-sensors.md).

## HandleDamage parameters and event pairs

```sqf
_target addEventHandler ["HandleDamage", {
    params ["_unit", "_selection", "_damage", "_source", "_projectile", "_hitIndex", "_instigator", "_hitPoint"];
    nil // nil keeps the proposed damage; a number overrides it
}];
```

- `_selection` and `_hitPoint` are `""` for structural (root) damage. `_hitIndex` is -1 then.
- One bullet on a vehicle usually gives two events: a structural acknowledgement with damage 0, then a per-section event (`hitengine` and similar) if it penetrated. A bullet that fails to penetrate gives only the first. A path through several zones gives several section events.
- When a vehicle dies, the engine fires death-cascade ammo at it (`FuelExplosion`, `HelicopterExploSmall`) and events with `_projectile` `""` and damage of 300 to 1200 per hitpoint. These are not the original hits. When you measure a weapon's contribution, group events by `_projectile` and discard the empty-projectile events.

Capture pattern for tests:

```sqf
uksf_dev_probe_dmgEvents = [];
_target addEventHandler ["HandleDamage", {
    params ["", "_selection", "_damage", "", "_projectile", "", "", "_hitPoint"];
    uksf_dev_probe_dmgEvents pushBack [_selection, _damage toFixed 3, _hitPoint, _projectile];
    nil
}];
```

## Explosive (indirect) damage falls off with the fourth power

```
0   <= d <= iHR     damage = iH                 (plateau)
iHR <  d <= 4*iHR   damage = iH / (d / iHR)^4   (falloff)
     d >  4*iHR     damage = 0
```

`iH` is `indirectHit`, `iHR` is `indirectHitRange`, and `d` is the distance from the blast to each hitpoint's centre. Every named hitpoint takes its own dose at the same time. Only `explosionShielding` and `minimalHit` on the hitpoint reduce it; fire-geometry armour does not apply. The curve is fixed in the engine. Rough outer kill radius for unarmoured infantry (about 0.33 damage): `iHR * (iH / 0.33)^0.25`. A small `iHR` (3 to 5 m) makes fragments the main killer outside a tight core. A vanilla-size `iHR` (10 to 13 m) saturates near misses and hides fragment effects.

Vanilla air-to-air values (Arma 3 2.20): `ammo_Missile_MediumRangeAABase` hit 600, iH 125, iHR 13; `ammo_Missile_ShortRangeAABase` iH 85, iHR 10; `ammo_Missile_LongRangeAABase` iHR 30; `M_Air_AA` 400, 100, 10; `Missile_AA_04_F` 100, 75, 9; `Missile_AA_03_F` 140, 90, 8; `M_Titan_AA` 80, 60, 6; `M_Zephyr` 170, 115, 12. Source: BI wiki *Arma 3: Damage Description* and the vanilla config.

## Fast jets filter small non-explosive projectiles

Fighter classes such as `B_Plane_Fighter_01_F` have root `armor` 65 and hitpoint armour multipliers of 1.5 to 3.5. By config arithmetic that is an effective section strength of about 100 to 230; this was not measured. Most small non-explosive projectiles reach no hitpoint section and give only the structural event (`_hitPoint` empty). Measured on that jet, about 30 projectiles per class (the totals column counts all HandleDamage events):

| Projectile (no explosive) | caliber | hit | section events / total | total damage |
|---|---|---|---|---|
| `B_556x45_Ball` | about 3 | 8 | 0/29 | 0 |
| `B_127x108_Ball` | about 5 | 25 | 0/28 | 1.25 |
| `ace_frag_medium` | 1.2 | 14 | 0/33 | 0 |
| `ace_frag_huge` | 2.8 | 40 | 1/34 | 0.43 |
| `uksf_air_weapons_frag_a2a_c10` | 10 | 28 | 5/85 | 0.67 |
| `uksf_air_weapons_frag_a2a_c20` | 20 | 28 | 10/77 | about 2 |
| `uksf_air_weapons_frag_a2a_c30` | 30 | 28 | 13/80 | about 4 |
| `uksf_air_weapons_frag_a2a_c50` | 50 | 28 | 9/83 | about 3 |
| `uksf_air_weapons_frag_a2a_c30` with hit 200 | 30 | 200 | 92/204 | jet killed |

Same jet, with explosive:

| Projectile | caliber | hit | indirectHit | explosive | section events / total | total damage |
|---|---|---|---|---|---|---|
| `B_30mm_HE` | 10 | 140 | 30 | 1 | 46/51 | 20.35 |
| custom round | 10 | 60 | 8 | 0.7 | 87/121 | 77 |

On `B_Heli_Light_01_F` (root `armor` 30) the same projectiles reach sections easily: `ace_frag_medium` 19/43 (damage 5.94), `B_127x108_Ball` 23/35 (15.58), `uksf_air_weapons_frag_a2a_c10` 42/73 (22.6).

What the rows show:

- At hit 28, a larger caliber did not help: caliber 10 to 50 reached sections on 6 to 17% of events, and caliber 50 did worse than 30. Raising the hit from 28 to 200 at caliber 30 was the only kinetic change that killed the jet. No hit value between 28 and 200 was measured.
- Both explosive rounds reached sections on most events and did far more damage than any kinetic row except hit 200. No `explosive` value below 0.7 was measured on the jet.
- Stock ACE fragment classes (`ace_frag_medium`, `ace_frag_huge`) almost never reach jet sections. The helicopter takes them.

For an air-to-air warhead that must damage jet subsystems, define a custom fragment class with a high hit and measure it on the jet with the method below.

Method: hold the target still on the ground (PFH sets velocity to zero), spawn the projectile at `[0,0,30]` above it with velocity `[0,0,-800]`, and count HandleDamage events with a non-empty `_hitPoint`.

## ACE frag configuration

```cpp
class my_ammo : SomeBase {
    ace_frag_skip = 0;          // 1 = never fragment
    ace_frag_force = 1;         // bypass the shouldFrag gate below
    ace_frag_charge = 4500;     // grams of explosive
    ace_frag_metal = 9500;      // grams of fragmenting metal
    ace_frag_gurney_c = 2700;   // m/s, Gurney constant (PBX/RDX about 2700, tritonal 2320)
    ace_frag_gurney_k = 0.5;    // geometry: 1/2 cylinder, 3/5 sphere
    ace_frag_classes[] = {"ace_frag_medium"};
};
```

When `charge`, `metal`, `gurney_c`, `gurney_k`, or `classes` is missing, ACE logs `Ammo class %1 lacks proper explosive properties definitions for frag!` and uses defaults (charge 1, metal 2, gurney_c 2440, gurney_k 0.5).

`ace_frag_fnc_shouldFrag` refuses to fragment when `ace_frag_skip == 1`, or, unless `ace_frag_force == 1`, when `explosive < 0.5`, `indirectHitRange < 4.5`, or `indirectHit * sqrt(indirectHitRange) < 35`. The `indirectHitRange < 4.5` check surprises authors who shrink `iHR` for a fragment-led kill profile: ACE then skips fragments without a message. Set `ace_frag_force = 1`.

Public estimates used for UKSF missiles (charge g, metal g, gurney_c, gurney_k): Meteor 4500, 9500, 2700, 0.5; AMRAAM 3800, 8000, 2700, 0.5; ASRAAM 1800, 3800, 2700, 0.5; AIM-9X 1700, 3600, 2700, 0.5; Titan AA 1020, 1980, 2501, 0.5; Hydra-70 387, 5800, 2700, 0.5; GBU-12 87000, 140000, 2320, 0.5. ACE `CfgAmmoFragParameters.hpp` covers most vanilla ammo; mod missiles need their own entries.

### Fragments need the Fired event path

`ace_frag_fnc_fired` runs from the Fired event and attaches the `Exploded` handler that spawns fragments. A projectile made with `createVehicle` and set off with `setDamage 1` or `triggerAmmo` never raised Fired, so it explodes with no fragments and no `frago:` RPT lines. In a synthetic test, call `[_posASL, "<ammo>"] call ace_frag_fnc_frago` yourself (it returns the fragment count), or fire a real weapon with `fire` or `forceWeaponFire`. Player and AI fire, and a scripted `triggerAmmo` on a fired missile, fragment normally.

## Overpressure and backblast

ACE `overpressure` covers backblast behind launchers and recoilless weapons, and overpressure in front of large guns.

- Keys, on the weapon, magazine, or ammo: `ace_overpressure_angle` (cone half-angle in degrees), `ace_overpressure_range` (metres), `ace_overpressure_damage` (peak damage, 0 to 1), `ace_overpressure_offset` (apex distance behind the muzzle), `ace_overpressure_priority`, and on vehicle weapons `ace_overpressure_backblast = 1` for a rear blast.
- `getOverPressureValues` takes all four numbers from the one config of weapon, magazine, and ammo with the highest priority (ties go to the weapon). It does not merge across them. Each config resolves its own values through inheritance per property.
- Dispatch: on foot a shot always uses `firedEHBB` (rear backblast). In a vehicle it uses `firedEHOP` (front) unless the weapon sets `ace_overpressure_backblast = 1`.
- The hit volume is a cone of the half-angle capped by a sphere of the range: a pie slice with a rounded end in plan view. A man is hit when inside both, and `lineIntersects` and `terrainIntersectASL` find nothing in between. Foliage and smoke do not block it.
- Damage = `sqrt(1 - dist/range) * sqrt(1 - angle/angleMax) * peak`, applied through ACE medical ("backblast").
- The firer is hurt only by reflection: a static object, vehicle, or terrain (incidence 25 degrees or more) within range behind them, and `ace_common` vehicle attenuation above 0.8. Self damage is `sqrt(1 - d/range) * sqrt(0.5) * peak`. `ace_overpressure_noReflection = 1` on a vehicle prevents it.
- The CBA settings `ace_overpressure_backblastDistanceCoefficient` and `overpressureDistanceCoefficient` scale the range. 0 turns the handler off. UKSF sets both to 1.

Resolved UKSF launcher values from config export 5.23.11 (half-angle, range, damage, offset): Carl Gustav M4 60, 15, 0.7, 1.05; Javelin 60, 10, 0.7, 1 (inherits the `Launcher` defaults); NLAW 30, 2, 0.6, 1.05; AT4 CS 30, 1, 0.2, 1; FIM-92 Stinger 45, 15, 0.3, 1; vanilla `Launcher` 60, 10, 0.7, 1.

For pilots: since ACE fork commit `165879ebb`, a player pilot's own weapons raise `ace_firedPlayerVehicle`, so overpressure and backblast apply. A pilot takes self-backblast only when cockpit attenuation is above 0.8 (Typhoon, F-35, C-130, A400M, Reaper 1; AH-6 0.9; Apache 0.1; UH-60, MH-60, Merlin, Dauphin 0.3) and a surface reflects within about 5 m. Event routing is on [ace-fired-event-routing](ace-fired-event-routing.md).

## Superseded pages

This page replaces: arma-handledamage-event-format, arma-indirecthit-quartic-falloff, arma-fast-jet-bullet-penetration-gate, ace-frag-config-requirements, ace-frag-spawn-requires-fired-eh-path, ace-overpressure-backblast-mechanics.
