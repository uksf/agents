---
title: "Arma 3 fast-jet HitPoint bullet penetration gate"
summary: "Fighter-class planes filter small-caliber non-explosive projectiles to root structural; per-hitpoint routing requires caliber>=20 (with substantial hit) OR explosive ammo."
---

# Arma 3 fast-jet HitPoint bullet penetration gate

Fast-jet vehicle classes (e.g. `B_Plane_Fighter_01_F` / Planes DLC F/A-181 family) are configured with high root `armor` (65) and HitPoint armor multipliers (1.5-3.5×) that yield effective per-section HP of 100-230. Small-caliber projectiles fail the bullet penetration check and **register HandleDamage as `selection=""` damage=0** — no per-hitpoint subsystem damage is applied.

## Empirical caliber threshold (B_Plane_Fighter_01_F, n=30 frags per class)

| Bullet (no explosive) | caliber | hit | hp_events / total | total dmg |
|---|---|---|---|---|
| `B_556x45_Ball` (rifle) | ~3 | 8 | 0/29 | 0 |
| `B_127x108_Ball` (.50 AP) | ~5 | 25 | 0/28 | 1.25 |
| `ace_frag_medium` | 1.2 | 14 | 0/33 | 0 |
| `ace_frag_huge` | 2.8 | 40 | 1/34 | 0.43 |
| `uksf_air_weapons_frag_a2a_c10` | 10 | 28 | 5/85 | 0.67 |
| `uksf_air_weapons_frag_a2a_c20` | 20 | 28 | 10/77 | ~2 |
| `uksf_air_weapons_frag_a2a_c30` | 30 | 28 | 13/80 | ~4 |
| `uksf_air_weapons_frag_a2a_c50` | 50 | 28 | 9/83 | ~3 |
| `uksf_air_weapons_frag_a2a_c30` (hit=200) | 30 | 200 | **92/204** | **kills** |

**Comparison — same plane, with explosive:**
| Bullet | caliber | hit | iH | explosive | hp_events | dmg |
|---|---|---|---|---|---|---|
| `B_30mm_HE` (vanilla) | 10 | 140 | 30 | 1 | 46/51 | 20.35 |
| custom (caliber 10, hit 60, iH 8, explosive 0.7) | 10 | 60 | 8 | 0.7 | 87/121 | 77 |

## Helo comparison (B_Heli_Light_01_F, root armor=30)

Same projectiles route per-hitpoint readily — helo's lower armor passes the penetration threshold:
- `ace_frag_medium`: 19/43 hp_events, 5.94 dmg
- `B_127x108_Ball`: 23/35 hp_events, 15.58 dmg
- `uksf_air_weapons_frag_a2a_c10` (no explosive, hit=28): 42/73 hp_events, 22.6 dmg

## The gate

Two paths through the plane fire-geometry to per-hitpoint damage:
1. **Bullet penetration**: caliber × hit kinetic energy must exceed effective HP (~100-230). At caliber=30 alone, hit~28 is borderline (~13/80 events); hit=200 is decisive.
2. **Explosive bypass**: `explosive ≥ 0.5` + meaningful `indirectHit` propagates as RADIUS damage through `explosionShielding` (per-hitpoint shielding multiplier) — bypasses the bullet penetration check entirely. At caliber=10 hit=60 explosive=0.7 the plane is effectively shredded.

## Practical implication for ACE frag warhead design

- **Stock ACE frag classes** (`ace_frag_small/medium/large/huge`, caliber 1.2-2.8) are filtered out by fast-jet HitPoints and contribute structural-only damage. Useless for plane subsystem disabling.
- For A2A weapons, define a custom frag class with **caliber ≥ 30 and a meaningful hit value** (50+) to reach plane subsystems via pure kinetic. Realistic for pre-formed-fragment warheads (steel/tungsten rods).
- Helos and ground vehicles accept any standard frag — the issue is fast-jet specific.

## Validation method

Spawn target stationary on ground (`enableSimulation` true, PFH locks velocity to zero), spawn projectile of class X at `[0,0,30]` velocity `[0,0,-800]`, fire HandleDamage EH on target, count events with non-empty `_hitPoint`. Empty `_hitPoint` events are structural-only routing.
