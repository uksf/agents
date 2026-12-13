---
title: "Meteor (UKSF) config tuning for head-on engagements"
summary: "Tune Meteor head-on configs via the arma-dev-test-server harness using detonationCpa (prox-fuze fire distance), not minDist sampled by the 0.05s PFH which undersamples the engine's finer collision step."
---

# Meteor (UKSF) config tuning for head-on engagements

Validated via `arma-dev-test-server` harness, vanilla jets (B_Plane_Fighter_01_F vs O_Plane_Fighter_02_F), co-altitude pure head-on, 250 m/s launcher / 300 m/s target, three ranges (2/5/10 km) × three iterations each. `detonationCpa` (distance at moment of prox-fuze fire) is the right metric, NOT `minDist` sampled by a 0.05 s PFH — PFH undersamples the engine's finer collision-step.

## Final config (Meteor `rksla3_ammo_meteor`)

| Field | Was | Now | Why |
|---|---|---|---|
| `maneuvrability` | 0 | **23** | Engine guidance assist restored; ACE rotation alone couldn't redirect 1000 m/s lateral momentum. Single biggest lead-error fix. |
| `initTime` | 0.5 | **0.1** | 500 ms ballistic was eating early-guidance window at short range; 5-10 m vertical drop during gravity-only phase. |
| ACE `pitchRate` | 45 | **60** | More terminal-phase turn authority. |
| ACE `yawRate` | 45 | **60** | Same. |
| ACE `navigationGain` | 4 | **3** | Less ZEM hunt at low LOS rate (head-on geometry has near-zero LOS rate → high-gain over-corrects). |
| ACE `proximityArmingTime` | 2 (inherited from `ace_missileguidance_type_AMRAAM`) | **0.5** | Arms within ~500 m so close head-on shots actually detonate. |

## Result — detonation CPA mean

| Range | Original | After fix |
|---|---|---|
| 2 km | 25-26 m | **11.6 m** |
| 5 km | 11-26 m | **6.8 m** |
| 10 km | 4-10 m | **3.9 m** |

AIM-120D baseline (unchanged) at 10 km: 5.6 m. Patched Meteor now matches/beats it.

## Remaining bottleneck — frag damage cliff

Even with CPA <5 m, damage profile vs fast jets is thresholded sharply by `indirectHitRange = 5` quartic falloff plus per-frag penetration gates (see `arma-fast-jet-bullet-penetration-gate.md`).

- CPA <2 m → consistent kill (dmg 1.0)
- CPA 2-5 m → partial dmg (0.3-0.6), no kill
- CPA 5-15 m → scratches (dmg 0.1-0.3)

Real player jinking widens operational CPA past 5 m → most hits feel like "scratches". Guidance is already at parity, so the frag plateau is the next pass.

## Nav-law upgrade: ZEM → AugmentedProportionalNavigation

`ace_missileguidance_type_AMRAAM` defaults to `defaultNavigationType = "ZeroEffortMiss"`. ACE's ZEM implementation is linear (`_zeroEffortMiss = _vectorToTarget + _closingVelocity * _timeToGo`) and **ignores `_targetAcceleration` despite receiving it as a param**. That is a 1980s-grade PN — appropriate for short-range IR AAMs but not a modern active-radar BVR like Meteor.

Real Meteor (and AIM-120D) use PN-class laws with **target acceleration feedforward** to compensate for evasive maneuvers. ACE's `AugmentedProportionalNavigation` (`fnc_navigationType_augmentedProNav.sqf`) explicitly implements this:

```sqf
_commandedAcceleration = _commandedAcceleration vectorAdd
    (_losDelta vectorMultiply (0.5 * _navigationGain * vectorMagnitude _targetAcceleration));
```

### Override Meteor only

```cpp
class ace_missileguidance : ace_missileguidance_type_AMRAAM {
    defaultNavigationType = "AugmentedProportionalNavigation";
    navigationTypes[] = { "AugmentedProportionalNavigation" };
    // ... other params
};
```

### Measured effect (target jink ±30° heading sine + throttled PFH simulating desync)

| Range | Throttle | Maneuver | ZEM cpa mean | APN cpa mean |
|---|---|---|---|---|
| 5 km | 60 Hz | straight | 3.4 m | 3.0 m |
| 5 km | 60 Hz | jink | 7.8 m | **2.6 m** |
| 5 km | 10 Hz | jink | 3.3 m | 4.1 m |
| 10 km | 60 Hz | straight | 5.6 m | 2.9 m |
| 10 km | 60 Hz | jink | 5.4 m | **1.9 m** |
| 10 km | 10 Hz | jink | **8.6 m** | **3.0 m** |

Across 8 scenarios × 3 iter each: mean cpa **6.1 → 3.2 m (~2× tighter)**. Worst case (10 km + desync + jink) drops from 8.6 m to 3.0 m. Kill rate tripled (1/24 → 3/24).

APN trips no observable downsides on straight-target rig. Realism + jink performance + desync robustness all point the same way.

## Test rig caveats

- `disableAI` does NOT stop the target jet's flight-model trim. Without `setVelocity` forcing each PFH tick, target wanders laterally **528 m in 4 s** despite ALL AI flags off. Forced velocity is mandatory for repeatable rig.
- Lateral envelope on the forced rig is **±5 m** purely from ZEM hunt at zero LOS rate. Vertical envelope **5-10 m** from gravity drop during init-phase ballistic.
- Vanilla target jet — UKSF-modified bbox/hitpoints may differ slightly. Re-validate against UKSF F-35 + opfor jet before claiming live-fire parity.
- 3 iterations per scenario is small; variance dominates. For decisions on marginal config tweaks, bump to 10+ iterations.

A desync-tick-throttle experiment predating APN found no straight-target CPA regression at 10-20 Hz — reverted; see [meteor-desync-throttle-reverted](../research/meteor-desync-throttle-reverted.md).
