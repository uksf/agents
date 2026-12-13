---
title: "Arma 3 indirectHit quartic falloff"
summary: "indirectHitRange is the FULL-damage plateau radius; beyond it damage falls off as `iH/(d/iHR)^4` to zero at 4*iHR."
---

# Arma 3 indirectHit quartic falloff

## Formula

```
0       ≤ d ≤ iHR        → damage = iH                         (plateau, full damage)
iHR     < d ≤ 4*iHR      → damage = iH / (d / iHR)^4           (quartic falloff)
        > 4*iHR          → damage = 0                          (cutoff)
```

`d` is Euclidean distance from the blast point to **each individual hitpoint's centre**. Per-hitpoint application happens simultaneously across every named HitPoint on the target — it is **not** restricted to the section nearest the blast.

Falloff is **hardcoded engine-side**, independent of warhead / typicalSpeed / explosive value.

## Per-hitpoint application

- Damage value computed per (blast → hitpoint) distance, not per (blast → projectile-impact-surface).
- Each hitpoint takes its own quartic-attenuated dose.
- Mitigated only by the per-hitpoint `explosionShielding` and `minimalHit` fields. **Bypasses fire-geometry armour** (the `caliber * armor` penetration check that gates direct bullet hits does NOT apply to indirect damage).

## Vanilla AAM reference values (Arma 3 v2.20)

| Class | hit | iH | iHR | Notes |
|---|---|---|---|---|
| `ammo_Missile_LongRangeAABase` | — | — | 30 | Inherited base for AMRAAM-class+ |
| `ammo_Missile_MediumRangeAABase` | 600 | 125 | 13 | AMRAAM analogue |
| `ammo_Missile_ShortRangeAABase` | — | 85 | 10 | Sidewinder/AIM-9X analogue |
| `M_Air_AA` (vanilla heli AA) | 400 | 100 | 10 | |
| `Missile_AA_04_F` (Macer) | 100 | 75 | 9 | IR AAM |
| `Missile_AA_03_F` (Sahr-3) | 140 | 90 | 8 | SARH AAM |
| `M_Titan_AA` (MANPAD) | 80 | 60 | 6 | |
| `M_Zephyr` (Centurion SAM) | 170 | 115 | 12 | |

Effective lethal radii under the quartic curve (~33% damage threshold for unarmoured infantry kill): plateau is `iHR`; outer kill ≈ `iHR * (iH/0.33)^0.25`.

## Practical implication

Setting `iHR` small (3-5m) forces a frag-dominant kill profile: plateau lethality only inside a tight overpressure radius, then sub-cap damage further out where ACE frag particles take over. Setting `iHR` large (10-13m, vanilla) gives uniform near-miss saturation but masks frag effects.

Source: BIS wiki *Arma 3: Damage Description* (Olds), forum threads on `iH`/`iHR` formula, vanilla `@cache/AllInOne220Full.cpp` config dump.
